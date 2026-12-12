import {AppShell} from './app-shell';import {RecordManager} from './record-manager';
type Field={name:string,label:string,type?:string,required?:boolean,options?:string[],placeholder?:string};
export function ModulePage({title,description,table,fields,columns,defaults={},empty}:{title:string,description:string,table:string,fields:Field[],columns:string[],defaults?:Record<string,unknown>,empty:string}){return <AppShell><RecordManager config={{title,description,table,fields,columns,defaults,empty}}/></AppShell>}
