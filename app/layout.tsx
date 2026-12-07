import type { Metadata } from 'next';import './globals.css';
export const metadata:Metadata={title:'StudyBloom — Plan Smarter. Learn Better.',description:'Your personal university study companion.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
