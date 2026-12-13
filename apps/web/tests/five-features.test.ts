import {describe,it,expect} from 'vitest';
import {preview} from '../src/lib/farm-size';
import {selectArea} from '../src/lib/bd-area';

describe('farm inputs',()=>{
  it('drops all descendants when the parent changes',()=>{
    const old={division:'1',district:'2',upazila:'3',union:'4',ward:'5'};
    expect(selectArea(old,'district','9')).toEqual({division:'1',district:'9'});
    expect(selectArea(old,'division','8')).toEqual({division:'8'});
    expect(selectArea(old,'union','6').ward).toBeUndefined();
    expect(selectArea(old,'upazila','3')).toEqual(old);
  });
  it('replaces the edited area with exact decimal addition',()=>{
    const one=[{id:'a',area_acres:'0.75'}];
    expect(preview(one,'০.২৫')?.classification).toBe('medium');
    expect(preview([...one,{id:'b',area_acres:'0.25'}],'4.25','b')).toEqual({acres:'5',count:2,classification:'large'});
    expect(preview(one,'0.249999999999999999999999999999999')?.classification).toBe('small');
    for(const bad of ['','-1','0','NaN','Infinity','10000.1','1-3'])expect(preview(one,bad)).toBeNull();
  });
});
