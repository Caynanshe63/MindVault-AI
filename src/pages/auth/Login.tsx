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
  const state = location.state as { from?: string; notice?: string } | null;
  const from = state?.from ?? "/";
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
        {state?.notice && !login.error && (
          <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
            {state.notice}
          </div>
        )}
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

        <Field
          id="password"
          label="Password"
          error={errors.password?.message}
          aside={
            <Link to="/forgot-password" className="text-sm font-medium text-violet-400 hover:text-violet-300">
              Forgot password?
            </Link>
          }
        >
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
