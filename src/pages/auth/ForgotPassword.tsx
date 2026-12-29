import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { forgotPasswordSchema, type ForgotPasswordValues } from "../../features/auth/auth.schemas";
import { useForgotPassword } from "../../features/auth/auth.api";
import { AuthLayout, Field, FormError, SubmitButton, inputClass } from "../../features/auth/AuthLayout";

function ForgotPassword() {
  const forgot = useForgotPassword();
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = handleSubmit((values) => forgot.mutate(values));

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to choose a new one"
      footer={
        <>
          Remembered it?{" "}
          <Link to="/login" className="font-medium text-violet-400 hover:text-violet-300">
            Back to log in
          </Link>
        </>
      }
    >
      {forgot.isSuccess ? (
        <div role="status" className="space-y-4 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400">
            <MailCheck size={24} aria-hidden />
          </div>
          <h2 className="text-lg font-semibold text-white">Check your email</h2>
          <p className="text-sm leading-6 text-slate-400">
            If an account exists for <span className="break-all font-medium text-slate-200">{getValues("email")}</span>, a reset link is
            on its way. It works once, for one hour. Check your spam folder if it doesn&apos;t arrive in a few minutes.
          </p>
          <button type="button" onClick={() => forgot.reset()} className="text-sm font-medium text-violet-400 hover:text-violet-300">
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <FormError message={forgot.error?.message} />
          <Field id="email" label="Email" error={errors.email?.message}>
            <input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              aria-invalid={!!errors.email}
              className={inputClass}
              {...register("email")}
            />
          </Field>
          <SubmitButton pending={forgot.isPending}>Send reset link</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}

export default ForgotPassword;
