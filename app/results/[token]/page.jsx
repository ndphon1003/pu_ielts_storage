import {notFound} from 'next/navigation';
import Review from '../../../components/review';
export const metadata={title:'Published results',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params}){
 const {token}=await params;
 const match=/^result\.([a-f0-9]{24})\.[A-Za-z0-9_-]{43}$/.exec(token);
 if(!match)notFound();
 return <Review id={match[1]} resultToken={token}/>;
}
