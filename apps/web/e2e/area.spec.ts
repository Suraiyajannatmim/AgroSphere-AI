import {openTestFarm} from './farm-fixture';
import {test,expect} from '@playwright/test';

const api=process.env.AGROSPHERE_API_URL||'http://127.0.0.1:8000/api/v1';
test.setTimeout(60000);
test.use({hasTouch:true});

test('search an area, save it with consent and retain its forecast location after reload',async({page,request})=>{
 await page.goto('/en');
 await openTestFarm(page);
 await expect(page.getByRole('heading',{name:'My farm',exact:true})).toBeVisible({timeout:15000});
 const token=await page.evaluate(()=>localStorage.getItem('agrosphere-token'));
 const headers={Authorization:`Bearer ${token}`};
 await page.route('**/locations/search?*',route=>route.fulfill({json:{results:[{id:'1',name:'Sylhet',label:'Sylhet, Sylhet Division, Bangladesh',district:'Sylhet',country:'Bangladesh',latitude:24.8949,longitude:91.8687}],source_name:'TEST FIXTURE · Open-Meteo response contract'}}));
 // Keep this regression deterministic/offline; backend tests verify provider dispatch.
 await page.route('**/flood/plots/*/outlook?*',async route=>{
  const farm=(await (await request.get(api+'/farms',{headers})).json())[0];
  const live=new URL(route.request().url()).searchParams.get('mode')==='LIVE';
  await route.fulfill({json:{hourly:Array.from({length:72},(_,i)=>({time:new Date(Date.now()+i*3600000).toISOString(),rain_mm:1})),total_mm:48,horizon_hours:48,threshold_mm:75,level:'monitor',reasons:[],disclaimer:'Test fixture, not a forecast',location:{lat:farm.latitude??24.0023,lon:farm.longitude??90.4264},meta:{mode:live?'LIVE':'DEMO',source_name:'TEST FIXTURE',is_simulated:!live,retrieved_at:new Date().toISOString()}}});
 });
 try{
  await page.getByRole('region',{name:'Weather for your plot'}).getByRole('link',{name:'Set farm location',exact:true}).click();
  await page.getByRole('region',{name:'Farm location'}).locator('summary').click();
  const editor=page.locator('.farm-location-editor');
  await editor.getByRole('textbox',{name:'Search any area'}).fill('Sylhet');
  await editor.getByRole('button',{name:'Search',exact:true}).click();
  await editor.getByRole('button',{name:'Sylhet, Sylhet Division, Bangladesh',exact:false}).click();
  await expect(editor.getByLabel('Latitude',{exact:true})).toHaveValue('24.8949');
  const save=editor.getByRole('button',{name:'Save area & use live weather'});
  await expect(save).toBeDisabled();
  await editor.getByRole('checkbox',{name:'Save this location for my farm'}).check();
  const patched=page.waitForResponse(r=>r.url().endsWith('/location')&&r.request().method()==='PATCH');
  await save.click();expect((await patched).ok()).toBeTruthy();
  const forecast = page.waitForRequest(r=>r.url().includes('/outlook?') && r.url().includes('mode=LIVE'));
  await page.locator('.farm-rail').getByRole('link',{name:'Home',exact:true}).click();
  await forecast;
  await expect(page.getByRole('region',{name:'Weather for your plot'})).toContainText('Sylhet, Sylhet Division, Bangladesh');
  const saved=(await (await request.get(api+'/farms',{headers})).json())[0];
  expect(saved.latitude).toBe(24.8949);expect(saved.longitude).toBe(91.8687);
  await page.goto('/en/farms');
  await page.getByRole('link',{name:`Open farm ${saved.name}`,exact:true}).click();
  await page.getByRole('region',{name:'Farm location'}).locator('summary').click();
  await expect(editor.getByLabel('Latitude',{exact:true})).toHaveValue('24.8949');
  // A map click must change the draft coordinate, rather than only panning a static map.
  const canvas=editor.getByTestId('area-map').locator('canvas');
  await expect(canvas).toBeVisible();
  await canvas.click({position:{x:35,y:40}});
  await expect(editor.getByLabel('Longitude',{exact:true})).not.toHaveValue('91.8687');
 }finally{await request.delete(api+'/me',{headers})}
});

test('manual coordinates remain available when area search is offline on mobile',async({page,request})=>{
 await page.setViewportSize({width:360,height:800});await page.goto('/en');
 await openTestFarm(page);
 await expect(page.getByRole('heading',{name:'My farm',exact:true})).toBeVisible({timeout:15000});
 const token=await page.evaluate(()=>localStorage.getItem('agrosphere-token'));
 try{
  await page.route('**/locations/search?*',route=>route.fulfill({status:503,json:{message:'Area search is unavailable. Select a map point or enter coordinates instead.'}}));
  await page.goto('/en/farms');
  await page.getByRole('link',{name:'Open farm Gazipur Demo Farm',exact:true}).tap();
  await page.getByRole('region',{name:'Farm location'}).locator('summary').click();
  const editor=page.locator('.farm-location-editor');
  await editor.getByRole('textbox',{name:'Search any area'}).fill('Village');
  await editor.getByRole('button',{name:'Search',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'Area search is unavailable'})).toBeVisible();
  await editor.getByLabel('Latitude',{exact:true}).fill('0');await editor.getByLabel('Longitude',{exact:true}).fill('90');
  await editor.getByRole('button',{name:'Use coordinates',exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'Map point'})).toContainText('0.00000, 90.00000');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
 }finally{await request.delete(api+'/me',{headers:{Authorization:`Bearer ${token}`}})}
});

test('farm cards open the right plots and plot tools use the chosen plot',async({page,request})=>{
 await page.goto('/en');
 await openTestFarm(page);
 await expect(page.getByRole('heading',{name:'My farm',exact:true})).toBeVisible();
 const token=await page.evaluate(()=>localStorage.getItem('agrosphere-token'));
 const headers={Authorization:`Bearer ${token}`};
 try{
  const farmsResponse=await request.get(api+'/farms',{headers});
  const [demoFarm]=await farmsResponse.json();
  const demoPlots=await (await request.get(api+'/plots',{headers})).json();
  const farmResponse=await request.post(api+'/farms',{headers,data:{name:'Sadik agro',district:'Kandirpar'}});
  expect(farmResponse.ok()).toBeTruthy();
  const farm=await farmResponse.json();

  await page.goto('/en/farms');
  const farmCard=page.getByRole('link',{name:'Open farm Sadik agro',exact:true});
  await expect(farmCard).toContainText('0 plots');
  await farmCard.focus();
  await page.keyboard.press('Enter');
  const detailPath=`/en/farms/${farm.id}`;
  await expect(page).toHaveURL(detailPath);
  await expect(page.getByRole('heading',{name:'Sadik agro',exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Farm location'})).toContainText('Kandirpar');
  const plots=page.getByRole('region',{name:'Crop plots'});
  await expect(plots).toContainText('Add your first plot');

  await page.getByRole('link',{name:'Add plot',exact:true}).click();
  const addPlot=page.getByRole('region',{name:'Add a crop plot'});
  await addPlot.getByLabel('New plot crop').selectOption('potato');
  await addPlot.getByLabel('Plot name').fill('South potato plot');
  await addPlot.getByLabel('Area (acres)').fill('1.5');
  const created=page.waitForResponse(res=>res.url()===api+'/plots'&&res.request().method()==='POST');
  await addPlot.getByRole('button',{name:'Add plot',exact:true}).click();
  const response=await created;
  expect(response.ok()).toBeTruthy();
  const plot=await response.json();
  expect(plot.farm_id).toBe(farm.id);
  await page.getByRole('dialog').getByText('Done').click();
  await expect(page).toHaveURL(/\/en\/dashboard#plot-weather$/);
  await expect(page.getByRole('combobox',{name:'Select plot'})).toHaveValue(plot.id);

  await page.goto(detailPath);
  const row=plots.getByRole('article',{name:'South potato plot'});
  await expect(row).toContainText('Potato · 1.5 acres · Vegetative');
  for(const otherPlot of demoPlots){
   await expect(plots.getByRole('article',{name:otherPlot.name,exact:true})).toHaveCount(0);
  }
  await row.getByText('Edit plot details',{exact:true}).click();
  await row.getByLabel('Plot name').fill('South field');
  await row.getByLabel('Crop stage').selectOption('Harvest');
  await row.getByRole('button',{name:'Save plot details'}).click();
  await page.getByRole('dialog').getByText('Done').click();
  const savedRow=plots.getByRole('article',{name:'South field'});
  await expect(savedRow).toContainText('Potato · 1.5 acres · Harvest');
  const saved=await (await request.get(api+'/plots/'+plot.id,{headers})).json();
  expect(saved).toMatchObject({name:'South field',stage:'Harvest',farm_id:farm.id});

  for(const [label,path] of [['Check crop','/en/agrodoctor'],['Farm records','/en/farm-tools'],['Weather','/en/dashboard#plot-weather']]){
   await page.goto('/en/dashboard');
   const selectedPlot=page.getByRole('combobox',{name:'Select plot'});
   await selectedPlot.selectOption(demoPlots[0].id);
   await expect(selectedPlot).toHaveValue(demoPlots[0].id);
   await page.goto(detailPath);
   await savedRow.getByRole('button',{name:label,exact:true}).click();
   await expect(page).toHaveURL(path);
   if(path==='/en/agrodoctor')await page.getByText('Switch farm plot',{exact:true}).click();
   await expect(page.getByRole('combobox',{name:'Select plot'})).toHaveValue(plot.id);
  }
  await page.goto(detailPath);
  await page.locator('main').getByRole('link',{name:'Farms and plots',exact:true}).click();
  await page.getByRole('link',{name:`Open farm ${demoFarm.name}`,exact:true}).click();
  await expect(page.getByRole('heading',{name:demoFarm.name,exact:true})).toBeVisible();
  await expect(plots.getByRole('article',{name:'South field'})).toHaveCount(0);

  await page.goto('/en/farms/unknown-farm');
  await expect(page.getByRole('heading',{name:'Farm not found'})).toBeVisible();
 }finally{await request.delete(api+'/me',{headers})}
});


test('administrative selections move the farm map without saving a preview pin',async({page,request})=>{
 await page.goto('/en');
 await openTestFarm(page);
 await expect(page.getByRole('heading',{name:'My farm',exact:true})).toBeVisible({timeout:15000});
 const token=await page.evaluate(()=>localStorage.getItem('agrosphere-token'));
 try{
  await page.goto('/en/farms');
  const form=page.locator('form').filter({has:page.getByLabel('Farm name',{exact:true})});
  const choose=async(level:string,place:string)=>{
   await form.getByRole('combobox',{name:level,exact:true}).fill(place);
   await form.getByRole('option',{name:new RegExp('^'+place+' ·')}).click();
  };
  await choose('Division','Chattogram');
  await choose('District','Chattogram');
  await expect(form.getByTestId('area-map')).toHaveAttribute('data-center-lat','22.335109');
  await choose('Upazila','Sitakunda');
  await expect(form.getByTestId('area-map')).toHaveAttribute('data-center-lat','22.543');
  await expect(form.getByTestId('area-map')).toHaveAttribute('data-center-lon','91.657');
  await expect(form.getByLabel('Latitude',{exact:true})).toHaveValue('');
  await expect(form.getByRole('checkbox',{name:/I confirm the pin/})).toBeDisabled();
 }finally{await request.delete(api+'/me',{headers:{Authorization:'Bearer '+token}})}
});
