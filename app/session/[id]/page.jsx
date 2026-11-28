import Workspace from '../../../components/workspace';
export const metadata={title:'Your exam session',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params}){const {id}=await params;return <Workspace id={id}/>;}
