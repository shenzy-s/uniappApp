import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'
const clean=q=>Object.fromEntries(Object.entries(q||{}).filter(([,v])=>v!==''&&v!=null))
async function list(url,q){try{const r=await http.get(url,clean(q));return{code:r?.code??API_CODE_SUCCESS,message:r?.msg||'success',rows:r?.rows||[],total:Number(r?.total||0)}}catch(e){return{code:500,message:e?.message||'加载失败',rows:[],total:0}}}
export const reconcilePriceApi={
  approvals:q=>list('/purchase/price-approval/list',q),
  configs:q=>list('/master/reconcile-config/list',q),
  outsource:q=>list('/master/outsource-price/list',q),
}
