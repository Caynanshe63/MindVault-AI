import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginSchema, type LoginValues } from "../../features/auth/auth.schemas";
import { useLogin } from "../../features/auth/auth.api";
import { AuthLayout, Field, FormError, SubmitButton, inputClass } from "../../features/auth/AuthLayout";
import { PasswordInput } from "../../components/ui/PasswordInput";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const login = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit((values) => {
    login.mutate(values, { onSuccess: () => navigate(from, { replace: true }) });
  });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to your knowledge vault"
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link to="/register" className="font-medium text-violet-400 hover:text-violet-300">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={login.error?.message} />

        <Field id="email" label="Email" error={errors.email?.message}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={!!errors.email}
            className={inputClass}
            {...register("email")}
          />
        </Field>

        <Field id="password" label="Password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="••••••••"
            aria-invalid={!!errors.password}
            className={inputClass}
            {...register("password")}
          />
        </Field>

        <SubmitButton pending={login.isPending}>Log in</SubmitButton>
      </form>
    </AuthLayout>
  );
}

export default Login;
