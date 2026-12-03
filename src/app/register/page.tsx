import { redirect } from "next/navigation";
import { getSessionStudent } from "@/lib/auth";
import { pickQuote } from "@/lib/quotes";
import RegisterForm from "@/components/RegisterForm";

export default async function RegisterPage() {
  if (await getSessionStudent()) redirect("/dashboard");

  return <RegisterForm quote={pickQuote()} />;
}
