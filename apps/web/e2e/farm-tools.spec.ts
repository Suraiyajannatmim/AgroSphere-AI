import {expect, test, type Page, type APIRequestContext} from '@playwright/test';

const api = process.env.E2E_API_URL || 'http://127.0.0.1:8333/api/v1';

async function demo(page:Page, request:APIRequestContext) {
  const result = await request.post(api + '/test/farm', {data:{}});
  expect(result.ok()).toBeTruthy();
  const {token} = await result.json();
  await page.addInitScript(value=>localStorage.setItem('agrosphere-token',value),token);
}

test('records farm tasks, cash and storage and reads an encrypted offline copy', async({page,context,request})=>{
  await demo(page,request);
  await page.goto('/en/farm-tools');
  await expect(page.getByRole('heading',{name:'Weekly crop advisory'})).toBeVisible();
  await page.getByLabel('Current crop stage').selectOption('Fruiting');
  await page.getByRole('button',{name:'Update growing details'}).click();
  await expect(page.getByText(/Inspect fruit for splits/)).toBeVisible();
  await page.getByRole('button',{name:'Remind me'}).first().click();
  await expect(page.getByRole('button',{name:'Complete',exact:true})).toBeVisible();
  await page.goto('/bn/farm-tools');
  await expect(page.getByRole('button',{name:'রিমাইন্ডার যোগ হয়েছে'})).toBeDisabled();
  await page.goto('/en/farm-tools');

  await page.getByRole('link',{name:'Cash ledger',exact:true}).click();
  await page.getByLabel('Description').fill('Seed cost');
  await page.getByLabel('Amount in BDT').fill('10.25');
  await page.getByRole('button',{name:'Save entry'}).click();
  await expect(page.getByText('Seed cost',{exact:true})).toBeVisible();
  await page.getByLabel('Entry type').selectOption('receipt');
  await page.getByLabel('Description').fill('Cash sale');
  await page.getByLabel('Amount in BDT').fill('30.5');
  await page.getByRole('button',{name:'Save entry'}).click();
  await expect(page.getByText('৳20.25',{exact:true})).toBeVisible();
  await page.getByLabel('Expected sale weight (kg)').fill('2');
  await page.getByRole('button',{name:'Calculate'}).click();
  await expect(page.getByText('৳5.13 per kg')).toBeVisible();

  await page.getByRole('link',{name:'Storage',exact:true}).click();
  await page.getByLabel('Batch name').fill('West field harvest');
  await page.getByLabel('Stored weight (kg)').fill('12.5');
  await page.getByRole('button',{name:'Save batch'}).click();
  await expect(page.getByRole('heading',{name:'West field harvest'})).toBeVisible();
  await page.getByText('Log a storage event',{exact:true}).click();
  await page.getByLabel('Event type').selectOption('loss');
  await page.getByLabel('Observation or reason').fill('Soft produce');
  await page.getByLabel('Weight (kg)',{exact:true}).fill('2.5');
  await page.getByRole('button',{name:'Save event'}).click();
  await expect(page.getByText('10 kg',{exact:true})).toBeVisible();
  await page.getByLabel('Event type').selectOption('removed');
  await page.getByLabel('Observation or reason').fill('Sold the remaining stock');
  await page.getByLabel('Weight (kg)',{exact:true}).fill('10');
  await page.getByRole('button',{name:'Save event'}).click();
  await expect(page.getByText('0 kg',{exact:true})).toBeVisible();
  await expect(page.getByText('There is no stock left to remove or record as a loss.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Save event'})).toBeDisabled();
  const sale=page.getByRole('listitem').filter({hasText:'Sold the remaining stock'});
  page.once('dialog',dialog=>void dialog.accept());
  await sale.getByRole('button',{name:'Delete event'}).click();
  await expect(page.getByText('10 kg',{exact:true})).toBeVisible();

  await page.getByRole('link',{name:'Community map'}).click();
  await expect(page.getByRole('img',{name:/Bangladesh district map/})).toBeVisible();
  await page.getByRole('combobox',{name:'District',exact:true}).selectOption({label:'Dhaka'});
  await expect(page.getByRole('heading',{name:'Dhaka · Tomato'})).toBeVisible();
  await expect(page.getByText(/No public reports to show/)).toBeVisible();

  await page.getByRole('link',{name:'Offline notebook',exact:true}).click();
  await page.getByLabel(/New notebook passphrase/).fill('a local notebook passphrase');
  await page.getByRole('button',{name:'Save encrypted copy'}).click();
  await expect(page.getByText(/Offline copy saved/)).toBeVisible();
  const stored = await page.evaluate(()=>localStorage.getItem('agrosphere-encrypted-notebook-v1'));
  expect(stored).toBeTruthy();
  expect(stored).not.toContain('Cash sale');
  await page.getByLabel(/New notebook passphrase/).fill('a different test passphrase');
  page.once('dialog',dialog=>void dialog.dismiss());
  await page.getByRole('button',{name:'Save encrypted copy'}).click();
  expect(await page.evaluate(()=>localStorage.getItem('agrosphere-encrypted-notebook-v1'))).toBe(stored);
  await context.setOffline(true);
  await page.getByRole('link',{name:'Open offline notebook'}).click();
  await expect(page.getByRole('heading',{name:'Offline farm notebook'})).toBeVisible();
  await page.getByLabel(/Notebook passphrase/).fill('wrong password');
  await page.getByRole('button',{name:/Unlock/}).click();
  await expect(page.getByText(/Could not unlock/)).toBeVisible();
  await page.getByLabel(/Notebook passphrase/).fill('a local notebook passphrase');
  await page.getByRole('button',{name:/Unlock/}).click();
  await expect(page.getByText(/Cash sale/)).toBeVisible();
  await expect(page.getByText(/West field harvest.*10 kg/)).toBeVisible();
  page.once('dialog',dialog=>void dialog.accept());
  await page.getByRole('button',{name:/Delete offline copy/}).click();
  await expect(page.getByText(/Offline copy deleted/)).toBeVisible();
});

test('Bangla dictation fills an editable draft and does not send it', async({page,request})=>{
  await demo(page,request);
  await page.addInitScript(()=>{
    Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:class {
      lang='';
      onresult?: (event:unknown)=>void;
      onend?: ()=>void;
      start(){
        if(this.lang==='bn-BD')this.onresult?.({results:[[{transcript:'পাতায় দাগ হয়েছে'}]]});
        this.onend?.();
      }
      stop(){this.onend?.();}
      abort(){this.onend?.();}
    }});
  });
  let sends=0;
  page.on('request',req=>{if(req.method()==='POST'&&req.url().includes('/farmer-chat/'))sends++;});
  await page.goto('/bn/farm-tools');
  await page.getByRole('button',{name:'কৃষি সহায়ক',exact:true}).click();
  await page.getByRole('button',{name:'বলে প্রশ্ন করুন'}).click();
  await expect(page.getByRole('textbox',{name:'আপনার প্রশ্ন'})).toHaveValue('পাতায় দাগ হয়েছে');
  await page.getByRole('textbox',{name:'আপনার প্রশ্ন'}).fill('টমেটোর পাতায় দাগ হয়েছে');
  expect(sends).toBe(0);
});

test('Community map refreshes eligible screenings after sharing and withdrawal',async({page,request})=>{
  const result=await request.post(api+'/test/farm',{data:{}});
  expect(result.ok()).toBeTruthy();
  const {token,plot_id:plotId}=await result.json();
  const base=api+'/farm-tools/plots/'+plotId;
  const caseId='example-eligible-screening';
  let shared=false;
  await page.addInitScript(value=>localStorage.setItem('agrosphere-token',value),token);
  await page.route(base,async route=>{
    const response=await route.fetch();
    const data=await response.json();
    await route.fulfill({response,json:{...data,sharing_allowed:true,shared_case_ids:shared?[caseId]:[]}});
  });
  await page.route(base+'/community/candidates',route=>route.fulfill({json:shared?[]:[
    {id:caseId,crop:'potato',observed_on:'2026-11-22',label:'Possible leaf damage'},
  ]}));
  await page.route(base+'/community',async route=>{
    expect(route.request().postDataJSON()).toEqual({case_id:caseId,consent:true});
    shared=true;
    await route.fulfill({json:{ok:true}});
  });
  await page.route(api+'/farm-tools/community/'+caseId,async route=>{
    shared=false;
    await route.fulfill({json:{ok:true}});
  });
  try{
    await page.goto('/en/farm-tools#community');
    const picker=page.getByLabel('Saved screening');
    await picker.selectOption(caseId);
    await expect(picker.locator('option:checked')).toContainText('Potato · Possible leaf damage');
    await page.getByRole('checkbox',{name:/Count my crop observation/}).check();
    await page.getByRole('button',{name:'Share observation'}).click();
    await expect(page.getByRole('link',{name:/Open shared screening/})).toBeVisible();
    await expect(picker).toBeDisabled();
    await page.getByRole('button',{name:'Withdraw',exact:true}).click();
    await expect(page.getByRole('link',{name:/Open shared screening/})).toHaveCount(0);
    await expect(picker).toBeEnabled();
  }finally{
    await request.delete(api+'/me',{headers:{Authorization:'Bearer '+token}});
  }
});

test('district results are visible and ask Farmer Chat without sending the current plot',async({page,request})=>{
  await page.setViewportSize({width:375,height:800});
  const response=await request.post(api+'/test/farm',{data:{}});
  expect(response.ok()).toBeTruthy();
  const {token}=await response.json();
  await page.addInitScript(value=>localStorage.setItem('agrosphere-token',value),token);
  await page.route(api+'/farm-tools/community?crop=potato',async route=>{
    const result=await route.fetch();
    const data=await result.json();
    data.districts=data.districts.map((district:{id:string;band:string|null})=>({
      ...district,band:district.id==='Cumilla'?'3–5':null,
    }));
    await route.fulfill({response:result,json:data});
  });
  const sent:Record<string,unknown>[]=[];
  await page.route(api+'/farmer-chat/messages',async route=>{
    sent.push(route.request().postDataJSON());
    await route.fulfill({json:{
      conversation_id:'test-district-chat',messages:[
        {id:'test-reply',role:'assistant',text:'Take a close-up photo and a wider photo of the plant.',mode:'rag'},
      ],
    }});
  });
  try{
    await page.goto('/en/farm-tools#community');
    await page.getByRole('combobox',{name:'Crop',exact:true}).selectOption('potato');
    const district=page.getByRole('combobox',{name:'District',exact:true});
    await district.selectOption({label:'Dhaka'});
    await expect(page.getByRole('heading',{name:'Dhaka · Potato'})).toBeVisible();
    await expect(page.getByText(/No public reports to show/)).toBeVisible();
    const ask=page.getByRole('button',{name:'Ask AI what to check'});
    await expect(ask).toBeEnabled();
    await expect(ask.locator('svg')).toHaveCSS('width','18px');
    await district.selectOption({label:'Cumilla'});
    await expect(page.getByRole('heading',{name:'Cumilla · Potato'})).toBeVisible();
    await expect(page.getByText('3–5 farmers shared screenings in this period.')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
    await ask.click();
    const chat=page.getByRole('dialog',{name:'Farmer chat'});
    await expect(chat.getByRole('textbox',{name:'Your question'})).toHaveValue(/potato in Cumilla district/);
    expect(sent).toHaveLength(0);
    await chat.getByRole('button',{name:'Send message'}).click();
    await expect(chat.getByText(/Take a close-up photo/)).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toHaveProperty('plot_id');
    expect(sent[0]).not.toHaveProperty('case_id');
  }finally{
    await request.delete(api+'/me',{headers:{Authorization:'Bearer '+token}});
  }
});
