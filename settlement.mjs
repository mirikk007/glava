// A fixed cutover rate keeps existing balances and checkout history reproducible.
export const sumPerLegacyRuble=146

export function migrateSettlement({db,one,all,run,tx}){
 tx(()=>{
  if(one('PRAGMA user_version').user_version>=19)return
  const rate=sumPerLegacyRuble
  const monetaryColumns={
   orders:['amount','royalty','list_amount','discount','snapshot'],
   payouts:['amount','snapshot'],ledger:['amount'],promotions:['budget'],
   channel_costs:['amount'],demand_offers:['price'],demand_requests:['price'],
   passes:['price'],pass_payments:['amount','fund','refund_amount'],
   print_orders:['item','shipping'],book_privileges:['amount']
  }
  for(const [table,columns] of Object.entries(monetaryColumns)){
   run('UPDATE '+table+' SET '+columns.map(column=>column+'='+column+'*?').join(', '),...columns.map(()=>rate))
  }
  for(const [table,column] of [['books','draft'],['books','live'],['versions','content'],['cases','version']]){
   run(`UPDATE ${table} SET ${column}=json_set(${column},'$.price',json_extract(${column},'$.price')*?)
    WHERE CASE WHEN json_valid(${column}) THEN json_type(${column},'$.price') IN ('integer','real') ELSE 0 END`,rate)
  }
  run("UPDATE books SET version=version+1 WHERE state!='pending'")
  run('UPDATE passes SET revision=revision+1')
  run('UPDATE demand_offers SET revision=revision+1')
  run('UPDATE print_orders SET revision=revision+1')
  for(const row of all('SELECT id,items,total,state FROM checkouts')){
   const items=JSON.parse(row.items)
   for(const item of items){
    for(const key of ['list','amount','discount','royalty'])if(typeof item[key]==='number')item[key]*=rate
   }
   run('UPDATE checkouts SET items=?,total=?,state=? WHERE id=?',JSON.stringify(items),row.total*rate,row.state==='pending'?'expired':row.state,row.id)
  }
  db.exec('PRAGMA user_version=19')
 })
}
