'use client';

import {useEffect,useId,useRef} from 'react';
import './features.css';

export function FeatureDialog({title,children,onClose}:{title:string; children:React.ReactNode; onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const id=useId();
  useEffect(()=>{
    const dialog=ref.current!;
    const previous=document.activeElement;
    dialog.showModal();
    return ()=>{dialog.close();if(previous instanceof HTMLElement)previous.focus();};
  },[]);
  return <dialog className="ag-dialog" aria-labelledby={id} ref={ref}
    onCancel={e=>{e.preventDefault();onClose();}}>
    <h2 tabIndex={-1} id={id}>{title}</h2>{children}
  </dialog>;
}
