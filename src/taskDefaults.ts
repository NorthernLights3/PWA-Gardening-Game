import type { Task } from './database'

export const initialTask = {
  title: 'Your first task',
  body: 'Add more tasks. Grow your gartden by ompleting tasks. Be sure to keep your garden looking beautiful. Enjoy!',
  priority: 'Medium',
  color: '#ed3038',
}

export function fruitTaskDetails(saved:Task|undefined,index:number){
  return saved ?? (index ? {...initialTask,title:'New task '+(index+1),body:''} : initialTask)
}
