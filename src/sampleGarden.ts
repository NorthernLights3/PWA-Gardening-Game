import { taskKey, type GardenSave } from './database'

export function createSampleGarden():GardenSave{
  const board=Array<string>(49).fill('grass')
  for(const id of [3,10,17,22,23,24,25,26,31,38,45])board[id]='path'
  for(const id of [32,33,39,40])board[id]='pond'
  const planted=Date.now()-4*3600000
  for(const [id,species] of [
    [1,'Daisy'],[5,'Tulip'],[14,'Sunflower'],[16,'Rose'],[19,'Lily'],
    [28,'Daffodil'],[32,'Lotus'],[40,'Lotus'],[44,'Bluebonnet'],[47,'Daisy'],
  ] as const)board[id]='flower:'+planted+':'+species

  const slots:GardenSave['slots']={}
  const tasks:GardenSave['tasks']={}
  function tree(id:number,titles:string[]){
    board[id]='tree'
    slots[id]=titles.map((title,index)=>{
      const color=['#ed3038','#ffaf22','#9859db','#67c53d','#ff659f'][index]
      tasks[taskKey(id,index)]={title,body:'',priority:'Medium',color}
      return index
    })
  }
  tree(8,['Water the herbs','Pick tomatoes','Turn the compost'])
  tree(12,['Fill the birdbath','Plant basil'])
  tree(36,['Sow carrots','Trim the hedge','Weed the path','Pick lemons','Feed the roses'])
  return {board,slots,tasks,previousBoard:null,legacyStage:null}
}
