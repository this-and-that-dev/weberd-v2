import { z } from "zod";

export const loginIdSchema = z
  .string()
  .trim()
  .email("아이디(이메일) 형식이 올바르지 않습니다.")
  .max(254, "아이디는 254자 이하로 입력하세요.")
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, "비밀번호는 8자 이상 입력하세요.")
  .max(128, "비밀번호는 128자 이하로 입력하세요.");

export const registerSchema = z
  .object({
    loginId: loginIdSchema,
    password: passwordSchema,
    passwordConfirm: z.string().min(1, "비밀번호 확인을 입력하세요."),
    name: z.string().trim().min(1, "이름을 입력하세요.").max(40, "이름은 40자 이하로 입력하세요."),
  })
  .refine((value) => value.password === value.passwordConfirm, {
    message: "비밀번호가 일치하지 않습니다.",
    path: ["passwordConfirm"],
  });

export const loginSchema = z.object({
  loginId: z
    .string()
    .trim()
    .max(254, "아이디는 254자 이하로 입력하세요."),
  password: z.string().min(1, "비밀번호를 입력하세요."),
});

function optionalPhoneOrEmailSchema() {
  return {
    phoneNumber: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .transform((value) => value || undefined),
    email: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .transform((value) => value?.toLowerCase() || undefined),
  };
}

function validatePhoneOrEmail(
  value: { phoneNumber?: string; email?: string },
  context: z.RefinementCtx,
) {
  if (!value.phoneNumber && !value.email) {
    context.addIssue({
      code: "custom",
      message: "핸드폰번호 또는 이메일 중 하나를 입력하세요.",
      path: ["form"],
    });
    return;
  }

  if (value.phoneNumber && !/^\d{3}-\d{4}-\d{4}$/.test(value.phoneNumber)) {
    context.addIssue({
      code: "custom",
      message: "핸드폰번호는 ###-####-#### 형식으로 입력하세요.",
      path: ["phoneNumber"],
    });
  }

  if (value.email) {
    const parsedEmail = z.string().email().safeParse(value.email);

    if (!parsedEmail.success) {
      context.addIssue({
        code: "custom",
        message: "이메일 형식이 올바르지 않습니다.",
        path: ["email"],
      });
    }
  }
}

function validateSinglePhoneOrEmail(
  value: { phoneNumber?: string; email?: string },
  context: z.RefinementCtx,
) {
  const hasPhoneNumber = Boolean(value.phoneNumber);
  const hasEmail = Boolean(value.email);

  if (hasPhoneNumber && hasEmail) {
    context.addIssue({
      code: "custom",
      message: "휴대폰번호 또는 이메일 중 하나만 입력하세요.",
      path: ["form"],
    });
    return;
  }

  if (!hasPhoneNumber && !hasEmail) {
    context.addIssue({
      code: "custom",
      message: "휴대폰번호 또는 이메일 중 하나를 선택해 입력하세요.",
      path: ["form"],
    });
    return;
  }

  validatePhoneOrEmail(value, context);
}

export const findLoginIdSchema = z
  .object({
    name: z.string().trim().min(1, "이름을 입력하세요.").max(40, "이름은 40자 이하로 입력하세요."),
    ...optionalPhoneOrEmailSchema(),
  })
  .superRefine((value, context) => {
    validateSinglePhoneOrEmail(value, context);
  });

export const changePasswordSchema = z
  .object({
    loginId: loginIdSchema,
    name: z.string().trim().min(1, "이름을 입력하세요.").max(40, "이름은 40자 이하로 입력하세요."),
    ...optionalPhoneOrEmailSchema(),
    newPassword: passwordSchema,
    newPasswordConfirm: z.string().min(1, "새 비밀번호 확인을 입력하세요."),
  })
  .superRefine((value, context) => {
    validateSinglePhoneOrEmail(value, context);

    if (value.newPassword !== value.newPasswordConfirm) {
      context.addIssue({
        code: "custom",
        message: "새 비밀번호가 일치하지 않습니다.",
        path: ["newPasswordConfirm"],
      });
    }
  });

export type RegisterInput = z.infer<typeof registerSchema>;
