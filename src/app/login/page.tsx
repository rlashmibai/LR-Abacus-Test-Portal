import { redirect } from "next/navigation";
import { getSessionStudent } from "@/lib/auth";
import { pickQuote } from "@/lib/quotes";
import LoginForm from "@/components/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  if (await getSessionStudent()) redirect("/dashboard");
  const { deleted } = await searchParams;

  return <LoginForm quote={pickQuote()} accountDeleted={deleted === "1"} />;
}
