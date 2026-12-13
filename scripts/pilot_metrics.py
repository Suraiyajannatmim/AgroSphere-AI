"""Offline paired pilot summary and cooperative monthly cost model. Python 3.10+."""
import argparse
import csv
from decimal import Decimal, InvalidOperation, ROUND_CEILING
import json
import re
from statistics import median


FLAGS = ('usual_correct', 'app_correct', 'usual_help', 'app_help', 'identified_demo',
         'explained_uncertainty', 'returned_day7')
TIMES = ('usual_seconds', 'app_seconds')
COLUMNS = ('code', 'first_method', *FLAGS, *TIMES)


def amount(text):
    if not re.fullmatch(r'[0-9]{1,9}(?:\.[0-9]{1,2})?', text):
        raise ValueError('Use a non-negative amount with at most two decimal places.')
    return Decimal(text)


def scenario(fee, fixed, variable, groups):
    """All monthly inputs are BDT, with variable expenses per cooperative."""
    margin = fee - variable
    return dict(mode='hypothetical', groups=groups, contribution_per_group_bdt=str(margin),
                monthly_balance_bdt=str(margin * groups - fixed),
                break_even_groups=int((fixed/margin).to_integral_value(rounding=ROUND_CEILING)) if margin > 0 else None)


def summarize(file):
    reader = csv.DictReader(file)
    if tuple(reader.fieldnames or ()) != COLUMNS:
        raise ValueError('Use the template header and column order without additional fields.')
    rows, seen = [], set()
    for line, row in enumerate(reader, 2):
        if (None in row or None in row.values() or not re.fullmatch(r'G[0-9]{2,5}', row['code'])
                or row['code'] in seen or row['first_method'] not in ('usual', 'app')
                or any(row[k] not in ('', '0', '1') for k in FLAGS)
                or any(row[k] and not re.fullmatch(r'[1-9]\d{0,4}', row[k]) for k in TIMES)):
            raise ValueError(f'Invalid or duplicate row {line}. Check codes, flags, order and time.')
        seen.add(row['code'])
        rows.append(row)
    result = dict(enrolled=len(rows), app_first=sum(r['first_method']=='app' for r in rows),
                  counts={k:{'yes':sum(r[k]=='1' for r in rows), 'missing':sum(not r[k] for r in rows)} for k in FLAGS})
    for method in ('usual', 'app'):
        success = [r for r in rows if r[method+'_correct']=='1']
        seconds = [int(r[method+'_seconds']) for r in success if r[method+'_seconds']]
        result[method] = dict(correct_without_help=sum(r[method+'_help']=='0' for r in success),
                              timed_correct=len(seconds), median_seconds_if_correct=median(seconds) if seconds else None)
    pairs = [int(r['usual_seconds']) - int(r['app_seconds']) for r in rows
             if r['app_correct']==r['usual_correct']=='1' and all(r[k] for k in TIMES)]
    result.update(timed_correct_pairs=len(pairs), median_paired_seconds_saved=median(pairs) if pairs else None)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv_path')
    parser.add_argument('--fee', required=True, type=amount)
    parser.add_argument('--fixed', required=True, type=amount)
    parser.add_argument('--variable', required=True, type=amount)
    parser.add_argument('--groups', required=True, type=int)
    args = parser.parse_args()
    if args.groups < 0:
        parser.error('Group count must be non-negative.')
    try:
        with open(args.csv_path, encoding='utf-8-sig', newline='') as file:
            print(json.dumps(dict(pilot=summarize(file),
                                  scenario=scenario(args.fee, args.fixed, args.variable, args.groups)), indent=2))
    except (ValueError, OSError, InvalidOperation) as exc:
        parser.error(str(exc))
