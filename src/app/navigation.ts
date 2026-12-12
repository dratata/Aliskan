import type {HabitId} from '../domain/types';
export type ModuleOptions={timerId?:string;mode?:'break';minutes?:number};
export type OpenModule=(id:string,habit?:HabitId,options?:ModuleOptions)=>void;
