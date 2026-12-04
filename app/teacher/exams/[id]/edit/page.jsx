import ExamEditor from '../../../../../components/exam-editor';
export default async function Page({params}){const {id}=await params;return <ExamEditor id={id}/>;}
