import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { resetPasswordSchema, type ResetPasswordValues } from "../../features/auth/auth.schemas";
import { useResetPassword } from "../../features/auth/auth.api";
import { AuthLayout, Field, FormError, SubmitButton, inputClass } from "../../features/auth/AuthLayout";
import { PasswordInput } from "../../components/ui/PasswordInput";

function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const navigate = useNavigate();
  const reset = useResetPassword();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema) });

  const onSubmit = handleSubmit(({ password }) => {
    reset.mutate(
      { token, password },
      { onSuccess: ({ message }) => navigate("/login", { replace: true, state: { notice: message } }) },
    );
  });

  const footer = (
    <Link to="/forgot-password" className="font-medium text-violet-400 hover:text-violet-300">
      Request a new link
    </Link>
  );

  if (!token) {
    return (
      <AuthLayout title="Reset link missing" subtitle="Open the link from your email, or ask for a new one" footer={footer}>
        <FormError message="This page needs the link from your reset email." />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="You'll be signed out on every device" footer={footer}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={reset.error?.message} />
        <Field id="password" label="New password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            autoFocus
            placeholder="At least 8 characters"
            aria-invalid={!!errors.password}
            className={inputClass}
            {...register("password")}
          />
        </Field>
        <Field id="confirmPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat your password"
            aria-invalid={!!errors.confirmPassword}
            className={inputClass}
            {...register("confirmPassword")}
          />
        </Field>
        <SubmitButton pending={reset.isPending}>Set new password</SubmitButton>
      </form>
    </AuthLayout>
  );
}

export default ResetPassword;
