import Review from '../../../../components/review';
export const metadata={title:'Your submission',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params}){const {id}=await params;return <Review id={id}/>;}
