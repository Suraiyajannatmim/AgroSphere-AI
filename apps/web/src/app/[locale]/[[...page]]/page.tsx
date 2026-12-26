import {notFound, redirect} from 'next/navigation';
import Workspace from '@/components/workspace';
import {ButtonPhoneDemo} from '@/components/button-phone-demo';
import {PublicFarmDemo} from '@/components/public-farm-demo';

const VALID_LOCALES = new Set(['en', 'bn']);
const VALID_PAGES = new Set([
  'dashboard','workflow','agrodoctor','market','agrorescue','action-center',
  'marketplace','farms','farm-tools','history','transparency','devices','settings','plans','landing','admin',
]);

export default async function Page({
  params,
}: {
  params: Promise<{locale: string; page?: string[]}>;
}) {
  const {locale, page} = await params;

  if (!VALID_LOCALES.has(locale)) notFound();
  const loc = locale as 'en' | 'bn';

  const segments = page ?? [];
  if (segments.length === 1 && segments[0] === 'phone-demo') return <ButtonPhoneDemo locale={loc}/>;
  if (segments.length === 1 && segments[0] === 'demo') return <PublicFarmDemo locale={loc}/>;
  if (segments[0] === 'floodcrop') redirect('/' + loc + '/dashboard#plot-weather');
  if (segments.length === 2 && segments[0] === 'marketplace' && segments[1] === 'admin') {
    redirect('/' + loc + '/admin');
  }
  if (segments.length === 0) {
    // root → landing
  } else {
    const root = segments[0];
    if (VALID_PAGES.has(root)) {
      // ok — single-segment page
    } else if (root === 'agrodoctor' && segments.length === 2 && segments[1]) {
      // agrodoctor/[id] detail view — ok
    } else {
      notFound();
    }
  }

  return (
    <Workspace locale={loc} page={segments.join('/') || 'landing'} />
  );
}
