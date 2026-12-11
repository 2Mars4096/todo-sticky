import { createContext } from 'react'
export const AssignmentEntry = createContext<{requested?:string;open:(id:string,date?:string)=>void;state?:(id:string)=>'ready'|'working'|'review'|'approved'|undefined} | undefined>(undefined)
