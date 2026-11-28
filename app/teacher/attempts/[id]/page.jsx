import Review from '../../../../components/review';
export default async function Page({params}){const {id}=await params;return <Review id={id} teacher/>;}
