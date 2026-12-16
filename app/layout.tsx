import type {Metadata} from "next";
import "./globals.css";
import {AuthProvider} from "@/components/auth-provider";
export const metadata:Metadata={title:"Spark AI — Think beyond",description:"Your intelligent workspace by Spark Stack International Tech Firm."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><AuthProvider>{children}</AuthProvider></body></html>}