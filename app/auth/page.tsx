import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export default function AuthPage() {
  // useSearchParams (?error=enlace) exige Suspense con cacheComponents.
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  );
}
