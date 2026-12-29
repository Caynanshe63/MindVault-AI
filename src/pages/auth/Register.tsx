import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { registerSchema, type RegisterValues } from "../../features/auth/auth.schemas";
import { useRegister } from "../../features/auth/auth.api";
import { ApiError } from "../../lib/api";
import { AuthLayout, Field, FormError, SubmitButton, inputClass } from "../../features/auth/AuthLayout";
import { PasswordInput } from "../../components/ui/PasswordInput";

const FIELDS = ["name", "email", "password"] as const;

function Register() {
  const navigate = useNavigate();
  const signUp = useRegister();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit((values) => {
    signUp.mutate(values, {
      onSuccess: () => navigate("/", { replace: true }),
      onError: (err) => {
        // Show server-side validation messages next to the matching field.
        if (err instanceof ApiError) {
          for (const field of FIELDS) {
            const message = err.fieldErrors[field]?.[0];
            if (message) setError(field, { message });
          }
          if (err.code === "CONFLICT") setError("email", { message: err.message });
        }
      },
    });
  });

  const formError =
    signUp.error instanceof ApiError && ["VALIDATION_ERROR", "CONFLICT"].includes(signUp.error.code)
      ? null
      : signUp.error?.message;

  return (
    <AuthLayout
      title="Create your vault"
      subtitle="Your knowledge. Organized. Connected. Intelligent."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-violet-400 hover:text-violet-300">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={formError} />

        <Field id="name" label="Full name" error={errors.name?.message}>
          <input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            aria-invalid={!!errors.name}
            className={inputClass}
            {...register("name")}
          />
        </Field>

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
            autoComplete="new-password"
            placeholder="At least 8 characters"
            aria-invalid={!!errors.password}
            className={inputClass}
            {...register("password")}
          />
        </Field>

        <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword?.message}>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat your password"
            aria-invalid={!!errors.confirmPassword}
            className={inputClass}
            {...register("confirmPassword")}
          />
        </Field>

        <SubmitButton pending={signUp.isPending}>Create account</SubmitButton>
      </form>
    </AuthLayout>
  );
}

export default Register;
