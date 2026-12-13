"""Read-only, plot-specific summaries of recorded evidence. No provider or order calls."""
from datetime import timedelta, timezone
from decimal import Decimal, ROUND_CEILING, ROUND_FLOOR
import re

from sqlalchemy import select

from .db import Record
from .field_watch import monitoring_state
from .services import parse_iso_utc


BRIEF = re.compile(
    r"(?:should i sell (?:my (?:crop|harvest) )?now or (?:wait|hold)|"
    r"(?:compare|review|show) my (?:harvest|sale|selling) plan|sell now or wait|"
    r"(?:আজ |এখন )?(?:ফসল )?বিক্রি করব (?:না|নাকি) অপেক্ষা করব|আমার বিক্রির পরিকল্পনা|"
    r"(?:ekhon |aj )?(?:foshol )?bikri korbo (?:naki|na) (?:opekkha korbo|wait korbo))[?।.! ]*", re.I)
DHAKA = timezone(timedelta(hours=6))


def load_evidence(db, user, plot, case):
    def latest(kind):
        return db.scalar(select(Record).where(
            Record.owner_id == user.id, Record.plot_id == plot.id, Record.kind == kind
        ).order_by(Record.created_at.desc(), Record.id.desc()).limit(1))

    result = {}
    plan = latest('rescue_plan')
    crop = plot.payload.get('crop')
    if plan and plan.payload.get('commodity') == crop:
        result['plan'] = plan.payload
        result['plan_time'] = plan.created_at
    screening = case or latest('case')
    if screening and screening.payload.get('crop') == crop:
        result['screening'] = dict(time=screening.created_at,
            simulated=bool((screening.payload.get('meta') or {}).get('is_simulated')),
            uncertain=bool((screening.payload.get('classification') or {}).get('abstained', True)))
    field = latest('field_watch')
    if field and field.payload.get('enabled'):
        result['field'] = monitoring_state(db, plot, field.payload)
    return result


def hold_threshold(plan):
    """Return a conservative per-kg price covering the saved net plus all later costs."""
    if plan.get('status') != 'ready':
        return None
    sales = [Decimal(o['net_bdt']) for o in plan['options'] if o['kind']=='sell_now' and o['feasible']]
    hold = next((o for o in plan['options'] if o['kind']=='hold'), None)
    params = plan['assumptions']
    if not sales or not hold or hold.get('net_bdt') is None or params.get('cold_storage') is not True:
        return None
    # Use unrounded weight. The option's displayed kilograms can round to zero.
    kg = Decimal(params['harvested_kg']) * (1 - Decimal(params['hold_loss_pct']) / 100)
    if kg <= 0:
        return None
    best = max(sales)
    threshold = ((best + Decimal(hold['costs_bdt'])) / kg).quantize(Decimal('0.01'), rounding=ROUND_CEILING)
    return best, Decimal(hold['net_bdt']), threshold


def loss_ceiling(plan, best):
    """Largest loss in hundredths of a percent covering the immediate net before rounding."""
    p = plan['assumptions']
    cost = Decimal(p['storage_cost_bdt'])
    full_value = Decimal(p['harvested_kg']) * Decimal(p['hold_price_bdt'])
    if full_value < best + cost:
        return None
    return (100 * (full_value - best - cost) / full_value).quantize(Decimal('0.01'), rounding=ROUND_FLOOR)


def reply(context, outlook, bn):
    def t(en, bangla):
        return bangla if bn else en

    def stamp(value):
        when = parse_iso_utc(value)
        return when.astimezone(DHAKA).strftime('%Y-%m-%d %H:%M') if when else t('time unknown','সময় অজানা')

    evidence = context.get('harvest', {})
    plan = evidence.get('plan')
    sources, lines = [], []
    actions = [dict(kind='navigate',target='/agrorescue',label=t('Open sale planner','বিক্রির পরিকল্পনা দেখুন'))]
    if not plan:
        lines.append(t('Select the plot and save a selling plan with saleable kg, actual offers and all costs.',
                       'জমি বেছে বিক্রির ওজন, ক্রেতার দর ও সব খরচ দিয়ে পরিকল্পনা সংরক্ষণ করুন।'))
    else:
        simulated = bool({'simulated_price','demo_scenario'} & set(plan['warnings']))
        label = t('Simulated sale plan','নমুনা বিক্রির পরিকল্পনা') if simulated else t('Saved sale plan','সংরক্ষিত বিক্রির পরিকল্পনা')
        date = stamp(evidence['plan_time'])
        sources.append(dict(label=label, detail=date + t(' Bangladesh time',' বাংলাদেশ সময়')))
        lines.append(f'{label} · {date} ' + t('(Bangladesh time). Recheck prices, costs and storage availability.',
                                            '(বাংলাদেশ সময়)। দর, খরচ ও সংরক্ষণের সুবিধা আবার যাচাই করুন।'))
        if not simulated and 'unconfirmed_quote' in plan['warnings']:
            lines.append(t('At least one buyer quote is unconfirmed. Treat this as a scenario only.',
                           'অন্তত একজন ক্রেতার দর অনিশ্চিত। এটি শুধু সম্ভাব্য হিসাব।'))
        if plan['status'] != 'ready':
            lines.append(t('No comparison yet. Check harvest readiness, missing transport costs and buyer confirmations.',
                           'এখনো তুলনা সম্ভব নয়। ফসল বিক্রির উপযোগিতা, ভাড়া এবং ক্রেতার দর নিশ্চিত করুন।'))
        elif comparison := hold_threshold(plan):
            best, later, threshold = comparison
            loss = plan['assumptions']['hold_loss_pct']
            lines.append(t(f'Under the saved assumptions, the best immediate sale leaves ৳{best}. '
                           f'With {loss}% loss, waiting would leave ৳{later}. To match the immediate sale after costs, '
                           f'aim for at least ৳{threshold}/kg. Both future price and loss are hypothetical.',
                           f'সংরক্ষিত হিসাবে এখন বিক্রির সেরা বিকল্পে হাতে থাকে ৳{best}। '
                           f'{loss}% ক্ষতি ধরলে অপেক্ষায় হাতে থাকবে ৳{later}। খরচ বাদে একই টাকা পেতে '
                           f'অন্তত ৳{threshold}/কেজি দর লাগবে। ভবিষ্যৎ দর ও ক্ষতি দুটোই কাল্পনিক।'))
            gap = abs(best-later)
            if not gap:
                lines.append(t('The two amounts are equal.', 'দুই ক্ষেত্রে একই টাকা থাকবে।'))
            elif best > later:
                lines.append(t(f'The immediate sale leads by ৳{gap}.',f'এখন বিক্রিতে ৳{gap} বেশি।'))
            else:
                lines.append(t(f'Waiting leads by ৳{gap} in this example.',f'এই হিসাবে অপেক্ষায় ৳{gap} বেশি।'))
            ceiling = loss_ceiling(plan, best)
            if ceiling is None:
                lines.append(t('Even with zero loss, the assumed later price does not cover the immediate net and later costs.',
                               'ক্ষতি না হলেও অনুমিত ভবিষ্যৎ দরে এখনকার বিক্রির সমান টাকা থাকবে না।'))
            else:
                lines.append(t(f'At the assumed later price, loss must stay at or below {ceiling}% to cover the immediate net before rounding.',
                               f'অনুমিত ভবিষ্যৎ দরে এখনকার সমান টাকা পেতে ক্ষতি {ceiling}% বা কম হতে হবে।'))
        else:
            p = plan['assumptions']
            missing = []
            if p.get('cold_storage') is not True:
                missing.append(t('suitable storage','উপযুক্ত সংরক্ষণের সুবিধা'))
            if p.get('hold_price_bdt') is None:
                missing.append(t('an assumed later price','সম্ভাব্য দর'))
            if p.get('hold_loss_pct') is None or Decimal(p['hold_loss_pct']) >= 100:
                missing.append(t('a remaining saleable quantity after loss','ক্ষতির পর বিক্রিযোগ্য ওজন'))
            if p.get('storage_cost_bdt') is None:
                missing.append(t('all later costs','পরবর্তী সব খরচ'))
            lines.append(t('To compare waiting, confirm ', 'অপেক্ষার হিসাব পেতে নিশ্চিত করুন ') +
                         ', '.join(missing) + t('.', '।'))
    if screen := evidence.get('screening'):
        label = t('Sample screening','নমুনা পরীক্ষা') if screen['simulated'] else t('Saved screening','সংরক্ষিত পরীক্ষা')
        sources.append(dict(label=label, detail=stamp(screen['time']) + t(' Bangladesh time',' বাংলাদেশ সময়')))
        lines.append(label + ' · ' + (t('Inconclusive. Inspect the crop with an adviser before relying on this plan.',
                                        'ফল অনিশ্চিত। পরিকল্পনা ব্যবহারের আগে পরামর্শকের সঙ্গে ফসল দেখুন।')
                                     if screen['uncertain'] else t('Check actual crop condition before sale.',
                                                                    'বিক্রির আগে ফসলের অবস্থা যাচাই করুন।')))
        actions.append(dict(kind='navigate',target='/agrodoctor',label=t('Review screening','পরীক্ষা দেখুন')))
    if field := evidence.get('field'):
        if field['state'] == 'recent':
            lines.append(t('A recent satellite image is available. Confirm changes in the field.',
                           'সাম্প্রতিক উপগ্রহচিত্র আছে। জমিতে গিয়ে পরিবর্তন যাচাই করুন।'))
        else:
            lines.append(t('Field Watch has no current usable result. Inspect the plot directly.',
                           'ফিল্ড ওয়াচে হালনাগাদ ব্যবহারযোগ্য তথ্য নেই। জমিতে গিয়ে দেখুন।'))
        sources.append(dict(label='Field Watch', detail=field['state'] + ' · ' +
                            t('Last image ','শেষ ছবি ') + stamp(field['captured_at']) + t(' Bangladesh time',' বাংলাদেশ সময়')))
    if context.get('plot'):
        lines.append(outlook['text'].split('\n\n')[0])
        actions.extend(outlook['actions'])
        sources.extend(outlook['sources'])
        lines.append(t('Check local conditions before moving produce. Rain and photos cannot establish a loss percentage.',
                       'ফসল পরিবহনের আগে স্থানীয় পরিস্থিতি দেখুন। বৃষ্টি ও ছবি থেকে ক্ষতির হার নির্ধারণ করা যায় না।'))
    text = '\n\n'.join(lines)
    if bn:
        text = text.translate(str.maketrans('0123456789','০১২৩৪৫৬৭৮৯'))
    return dict(text=text, mode='tool', actions=actions, sources=sources)
