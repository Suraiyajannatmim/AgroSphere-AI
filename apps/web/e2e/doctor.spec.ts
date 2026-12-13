import {test,expect,type Page} from '@playwright/test';
const api=process.env.E2E_API_URL||'http://127.0.0.1:8300/api/v1';
const photo={name:'leaf.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')};
async function visionCapabilities(page:Page) {
 await page.route('**/doctor/capabilities',async route=>{
  const capabilities=await (await route.fetch()).json();
  await route.fulfill({json:{...capabilities,provider:'groq',automatic_crop_detection:true}});
 });
}

async function previewPotato(page:Page) {
 await visionCapabilities(page);
 await page.route('**/doctor/cases',async route=>{
  if(route.request().method()!=='POST')return route.continue();
  await route.fulfill({json:{
   crop:'potato', assessment:{subject:'Potato leaf',part:'leaf',outcome:'uncertain',signs:[],
    explanation:'Retake the photo.',uncertainty:'Unable to resolve the cause.'},
   classification:{top_label:'unknown',abstained:true},model:{version:'test-vision'},advice:['Retake the photo.'],
  }});
 });
}

async function uploadCropPhoto(page:Page) {
 await expect(page.getByRole('button',{name:'Choose a photo'})).toBeEnabled();
 await page.getByLabel('Upload crop photo',{exact:true}).setInputFiles(photo);
 await page.getByRole('button',{name:/^Screen (?:photo|& save observation)$/}).click();
}

test('new farmer recovers the farm list, creates a farm and saves a potato plot in AgroDoctor',async({page,request})=>{
 const reg=await request.post(api+'/auth/demo',{data:{name:'Farm selector test'}});
 expect(reg.ok()).toBeTruthy();
 const {token}=await reg.json();
 const headers={Authorization:'Bearer '+token};
 const farms=await (await request.get(api+'/farms',{headers})).json();
 expect(farms).toHaveLength(1);
 expect((await request.delete(api+'/farms/'+farms[0].id,{headers})).ok()).toBeTruthy();
 await page.addInitScript(t=>localStorage.setItem('agrosphere-token',t),token);
 let unavailable=true;
 await page.route('**/api/v1/farms',route=>unavailable&&route.request().method()==='GET'
   ?route.fulfill({status:503,json:{message:'temporarily unavailable'}}):route.continue());
 await previewPotato(page);
 await page.goto('/en/agrodoctor');
 await uploadCropPhoto(page);
 const retry=page.getByRole('button',{name:'Retry loading farms'});
 await expect(retry).toBeVisible({timeout:15000});
 await expect(page.getByLabel('New crop plot farm')).toHaveCount(0);
 unavailable=false;
 await retry.click();
 await page.getByLabel('Farm name',{exact:true}).fill('My first farm');
 await page.getByLabel('Farm district',{exact:true}).fill('Gazipur');
 await page.getByRole('button',{name:'Create farm',exact:true}).click();
 const farm=page.getByLabel('New crop plot farm');
 await expect(farm.locator('option:checked')).toHaveText('My first farm');
 await page.getByLabel('New crop plot name').fill('FF');
 const created=page.waitForResponse(response=>response.url()===api+'/plots'&&response.request().method()==='POST');
 await page.getByRole('button',{name:'Create crop plot'}).click();
 expect((await created).ok()).toBeTruthy();
 await page.getByRole('dialog').getByText('Continue').click();
 await page.getByRole('dialog').getByText('Maybe later').click();
 const saved=await (await request.get(api+'/plots',{headers})).json();
 expect(saved).toEqual(expect.arrayContaining([expect.objectContaining({name:'FF',crop:'potato'})]));
});
test('switching plots discards the previous upload and ignores its late response',async({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/en/agrodoctor');
 await expect(page.getByLabel('Screening crop',{exact:true})).toHaveCount(0);
 const headers={Authorization:'Bearer '+session.token};
 const [farm]=await (await request.get(api+'/farms',{headers})).json();
 const potato=await (await request.post(api+'/plots',{headers,data:{farm_id:farm.id,name:'Potato plot',crop:'potato',area_acres:'1'}})).json();
 await page.getByText('Switch farm plot',{exact:true}).click();
 await page.getByLabel('Select plot',{exact:true}).selectOption(potato.id);
 await page.locator('input[aria-label="Upload leaf photo"], input[aria-label="Upload crop photo"]').setInputFiles(photo);
 let started=false;
 await page.route('**/doctor/cases',async route=>{
  if(route.request().method()!=='POST')return route.continue();
  started=true;
  await new Promise(resolve=>setTimeout(resolve,1500));
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:'stale',model:{version:'OLD-UPLOAD'}})}).catch(()=>{});
 });
 await page.getByRole('button',{name:'Screen & save observation'}).click();
 await expect.poll(()=>started).toBe(true);
 await expect(page.getByRole('button',{name:'Checking image…'})).toBeDisabled();
 const preview=page.getByAltText(/Selected (?:leaf for screening|crop photo)/);
 const selectedPreview=await preview.getAttribute('src');
 await page.locator('.dropzone').evaluate(element=>{
  const data=new DataTransfer();data.items.add(new File(['other'],'other.png',{type:'image/png'}));
  element.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:data}));
 });
 await expect(preview).toHaveAttribute('src',selectedPreview!);
 await page.getByLabel('Select plot',{exact:true}).selectOption(session.plot_id);
 await page.waitForTimeout(1800);
 await expect(page.getByText('OLD-UPLOAD')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Screen & save observation'})).toBeDisabled();
 expect(errors).toEqual([]);
});

test('a detected potato leaf can be previewed without a plot',async({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 const headers={Authorization:'Bearer '+session.token};
 const [farm]=await (await request.get(api+'/farms',{headers})).json();
 expect((await request.delete(api+'/farms/'+farm.id,{headers})).ok()).toBeTruthy();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 await previewPotato(page);
 await page.goto('/en/agrodoctor');
 await uploadCropPhoto(page);
 const result=page.getByRole('region',{name:'Screening result'});
 await expect(result).toContainText('Potato leaf');
 await expect(result).toContainText('Screening preview');
 await result.getByText('Check for other potato leaf problems').click();
 await expect(result.getByRole('heading',{name:/potato leafroll/})).toBeVisible();
 await expect(result.getByRole('heading',{name:/virus-like mosaic/})).toBeVisible();
 await expect(result.getByRole('heading',{name:/blackleg/})).toBeVisible();
 expect((await (await request.get(api+'/doctor/cases',{headers})).json()).total).toBe(0);
});

test('history loads older records and clears when plots change',async({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 const headers={Authorization:'Bearer '+session.token};
 const farm=(await (await request.get(api+'/farms',{headers})).json())[0];
 const second=await (await request.post(api+'/plots',{headers,data:{farm_id:farm.id,name:'Empty rice plot',crop:'rice',area_acres:'1'}})).json();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 await page.route('**/doctor/cases?*',async route=>{
  const query=new URL(route.request().url()).searchParams;
  const offset=Number(query.get('offset')||0);const total=query.get('plot_id')===session.plot_id?21:0;
  const items=Array.from({length:Math.min(20,Math.max(0,total-offset))},(_,i)=>({id:'history-'+(offset+i),crop:'tomato',plot_id:session.plot_id,plot_name:'Tomato history',created_at:'2026-11-17T00:00:00Z',classification:{abstained:true,top_label:'unknown'},model:{version:'legacy-tomato'}}));
  await route.fulfill({json:{items,total,offset,limit:20,has_more:offset+20<total}});
 });
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/en/history');
 await page.getByLabel('Select plot',{exact:true}).selectOption(session.plot_id);
 await expect(page.getByText('Showing 20 of 21 saved screenings for this plot.')).toBeVisible();
 await page.getByRole('button',{name:'Load older screenings'}).click();
 await expect(page.getByText('Showing 21 of 21 saved screenings for this plot.')).toBeVisible();
 await page.getByLabel('Select plot',{exact:true}).selectOption(second.id);
 await expect(page.getByText('Showing 0 of 0 saved screenings for this plot.')).toBeVisible();
 await expect(page.getByText('Tomato history')).toHaveCount(0);expect(errors).toEqual([]);
});

test('saved photo, newest notes and missing-photo detail stay usable',async({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 const headers={Authorization:'Bearer '+session.token};
 const upload=await request.post(api+'/doctor/cases',{headers,multipart:{plot_id:session.plot_id,screening_mode:'local_leaf',plant_part:'leaf',image:photo}});
 expect(upload.ok()).toBeTruthy();const saved=await upload.json();
 for(const note of ['First saved note','Latest saved note'])await request.post(api+`/doctor/cases/${saved.id}/feedback`,{headers,data:{note}});
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 await page.goto('/en/agrodoctor/'+saved.id);
 await expect(page.getByAltText('Submitted leaf photo')).toBeVisible();
 await expect(page.getByRole('button',{name:'Download photo'})).toBeEnabled();
 await expect(page.getByLabel('New note',{exact:true})).toHaveValue('');
 const notes=page.locator('.timeline-row p');await expect(notes.nth(0)).toHaveText('Latest saved note');
 await page.route('**/doctor/cases/*/image',route=>route.fulfill({status:410,json:{message:'Photo gone'}}));
 await page.reload();
 await expect(page.getByText('Photo no longer available. Case metadata is preserved.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Export CSV'})).toBeEnabled();
});
test('unavailable crop model disables screening',async({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 await page.route('**/doctor/capabilities',async route=>{
  const response=await route.fetch();const data=await response.json();
  data.provider='local';
  data.research_leaf_model=null;
  data.research_produce_model=null;
  data.crops=data.crops.map((crop:Record<string,unknown>)=>({...crop,available:false}));
  await route.fulfill({json:data});
 });
 await page.goto('/en/agrodoctor');
 await expect(page.getByText('Model unavailable for this crop.')).toBeVisible();
 // Local file selection is still possible. A disabled crop must never submit that photo.
 const uploads:string[]=[];
 page.on('request', r=>{if(r.method()==='POST' && r.url().includes('/doctor/cases'))uploads.push(r.url())});
 await page.getByLabel('Upload leaf photo',{exact:true}).setInputFiles(photo);
 await expect(page.getByAltText('Selected leaf for screening')).toBeVisible();
 await expect(page.getByRole('button',{name:'Screen & save observation'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Screen photo',exact:true})).toHaveCount(0);
 expect(uploads).toEqual([]);
});

test('delayed plot creation respects a newer selected plot',async({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 const headers={Authorization:'Bearer '+session.token};
 const farms=await (await request.get(api+'/farms',{headers})).json();
 const second=await (await request.post(api+'/plots',{headers,data:{farm_id:farms[0].id,name:'Other rice plot',crop:'rice',area_acres:'1'}})).json();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 await previewPotato(page);
 await page.goto('/en/agrodoctor');
 await page.getByText('Switch farm plot',{exact:true}).click();
 await page.getByLabel('Select plot',{exact:true}).selectOption(session.plot_id);
 await uploadCropPhoto(page);
 await page.getByLabel('New crop plot name',{exact:true}).fill('Delayed potato plot');
 let started=false;
 await page.route('**/api/v1/plots',async route=>{
  if(route.request().method()!=='POST')return route.continue();
  const response=await route.fetch();started=true;
  await new Promise(resolve=>setTimeout(resolve,1500));
  await route.fulfill({response}).catch(()=>{});
 });
 await page.getByRole('button',{name:'Create crop plot'}).click();
 await expect.poll(()=>started).toBe(true);
 await page.getByLabel('Select plot',{exact:true}).selectOption(second.id);
 await page.waitForTimeout(1800);
 await expect(page.getByLabel('Select plot',{exact:true})).toHaveValue(second.id);
 await expect(page.getByLabel('Matching plot',{exact:true})).toHaveCount(0);
});

test('photo controls wait for the initial owned plot',async({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 let release:()=>void=()=>{};const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/api/v1/plots',async route=>{const response=await route.fetch();await gate;await route.fulfill({response})});
 await page.goto('/en/agrodoctor');
 await expect(page.getByRole('button',{name:'Choose a photo'})).toBeDisabled();
 release();
 await expect(page.getByRole('button',{name:'Choose a photo'})).toBeEnabled();
});


test('vision identifies produce with no crop dropdown and shows evidence on a mismatched plot', async ({page, request}) => {
 const session = await (await request.post(api+'/auth/demo', {data:{}})).json();
 await page.addInitScript(token => localStorage.setItem('agrosphere-token', token), session.token);
 await page.route('**/doctor/capabilities', async route => {
  const capabilities = await (await route.fetch()).json();
  await route.fulfill({json:{...capabilities, provider:'groq', automatic_crop_detection:true}});
 });
 const explanation = 'The exposed flesh shows damage extending beneath the skin.';
 await page.route('**/doctor/cases', async route => {
  if (route.request().method() !== 'POST') return route.continue();
  const form = route.request().postDataBuffer()?.toString('latin1') || '';
  expect(form).toContain('name="crop"\r\n\r\nauto');
  expect(form).toContain('name="plant_part"\r\n\r\nauto');
  expect(form).toContain(session.plot_id);
  await route.fulfill({json:{
   crop:'potato', classification:{top_label:'Possible internal decay'}, model:{version:'test-vision'},
   assessment:{subject:'Potato tuber', outcome:'possible_condition', condition:'Possible internal decay',
    signs:['Dark patches under the skin.'], explanation, uncertainty:'The cause is unresolved.'},
   advice:['Check the rest of the batch.']
  }});
 });
 await page.goto('/en/agrodoctor');
 await expect(page.getByLabel('Screening crop',{exact:true})).toHaveCount(0);
 await expect(page.getByText(/(?:Standard screening sends the photo|Screening sends this photo) to Groq/)).toBeVisible();
 await uploadCropPhoto(page);
 const result = page.getByRole('region', {name:'Screening result'});
 await expect(result).toContainText('Dark patches under the skin.');
 await expect(result).toContainText(explanation);
 await expect(result).toContainText('Screening preview');
});

test('cloud outage offers a local retry only after the farmer confirms a leaf', async ({page, request}) => {
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 await page.route('**/doctor/capabilities', async route => {
  const data=await (await route.fetch()).json();
  await route.fulfill({json:{...data,provider:'groq'}});
 });
 const uploads:string[]=[];
 await page.route('**/doctor/cases',async route=>{
  if(route.request().method()!=='POST') return route.continue();
  const body=route.request().postDataBuffer()!.toString('latin1');
  uploads.push(body);
  if(uploads.length===1)return route.fulfill({status:503,json:{code:'VISION_UNAVAILABLE',message:'Groq vision is unavailable.'}});
  await route.fulfill({json:{
   crop:'tomato',status:'unable_to_classify',fallback_reason:'vision_unavailable',
   classification:{top_label:'unknown',abstained:true,score:null,alternatives:[],rejection_reason:'conflicting_leaf_views',pattern_hint:'blight_like'},
   model:{version:'local-research',available:true},quality_flags:[],meta:{mode:'MIXED'},advice:['Take a second photo.'],
  }});
 });
 await page.goto('/en/agrodoctor');
 await page.getByLabel('Upload crop photo',{exact:true}).setInputFiles(photo);
 await page.getByRole('button',{name:'Screen & save observation',exact:true}).click();
 await expect(page.getByRole('alert').filter({hasText:'unavailable'})).toBeVisible();
 await page.getByRole('button',{name:'This is a leaf · use local screening'}).click();
 const result=page.getByRole('region',{name:'Screening result'});
 await expect(result).toContainText('Local leaf screening');
 await expect(result).toContainText('The center and the full photo resembled different blight references.');
 await expect(result.getByRole('heading',{level:2}).first()).toHaveText('Blight-like pattern · cause uncertain');
 expect(uploads).toHaveLength(2);
 expect(uploads[0]).toContain('name="plant_part"\r\n\r\nauto');
 expect(uploads[1]).toContain('name="plant_part"\r\n\r\nleaf');
 expect(uploads[1]).toContain('name="screening_mode"\r\n\r\nlocal_leaf');
 for(const body of uploads){
  expect(body).toContain('filename="leaf.png"');expect(body).toContain(session.plot_id);
 }
});

test('explicit produce stays in vision mode and shows the image finding before general advice', async ({page,request})=>{
 const session=await (await request.post(api+'/auth/demo',{data:{}})).json();
 await page.addInitScript(token=>localStorage.setItem('agrosphere-token',token),session.token);
 await page.route('**/doctor/capabilities',async route=>{
  const data=await (await route.fetch()).json();await route.fulfill({json:{...data,provider:'groq'}});
 });
 let attempts=0;
 await page.route('**/doctor/cases',async route=>{
  if(route.request().method()!=='POST')return route.continue();
  const body=route.request().postDataBuffer()!.toString('latin1');
  expect(body).toContain('name="plant_part"\r\n\r\nother');expect(body).not.toContain('local_leaf');
  if(++attempts===1)return route.fulfill({status:429,json:{code:'VISION_UNAVAILABLE',message:'Try again in 2 seconds.'}});
  await route.fulfill({json:{crop:'potato',classification:{abstained:true,top_label:'unknown'},model:{version:'test-vision'},
   assessment:{subject:'Potato tuber',part:'produce',crop_match:'match',outcome:'uncertain',pattern:'Rough raised skin patches',signs:['Rough patches on the skin.'],
    explanation:'Several conditions can affect tuber skin.',uncertainty:'The cause is unclear.',
    field_check:{possible_explanation:'The skin changes can resemble scab.',next_check:'Check another tuber.',source_url:'https://extension.umn.edu/'}},
   advice:['Check nearby tubers.']}});
 });
 await page.goto('/en/agrodoctor');
 await page.getByText('Add symptoms or a note (optional)',{exact:true}).click();
 await page.getByRole('radio',{name:'Fruit, vegetable or tuber'}).check();
 await page.getByLabel('Upload crop photo',{exact:true}).setInputFiles(photo);
 await page.getByRole('button',{name:'Screen & save observation',exact:true}).click();
 await expect(page.getByRole('alert').filter({hasText:'2 seconds'})).toBeVisible();
 await expect(page.getByRole('button',{name:'This is a leaf · use local screening'})).toHaveCount(0);
 await page.getByRole('button',{name:'Screen & save observation',exact:true}).click();
 const result=page.getByRole('region',{name:'Screening result'});
 await expect(result.getByRole('heading',{level:2}).first()).toHaveText('Rough raised skin patches');
 await expect(result).toContainText('The skin changes can resemble scab.');
 await expect(result).toContainText('Check another tuber.');
 await expect(result.getByRole('link',{name:'Field reference'})).toHaveAttribute('href','https://extension.umn.edu/');
});
