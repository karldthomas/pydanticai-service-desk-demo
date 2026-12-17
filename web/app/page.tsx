import { SignInForm } from '@/components/auth/sign-in-form'
import { Wordmark } from '@/components/wordmark'

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <div className="flex flex-col gap-6">
          <Wordmark />
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-balance">IT Service Desk</h1>
            <p className="leading-relaxed text-muted-foreground text-pretty">
              Welcome back. Sign in to get help with your devices, apps, and access, and to follow
              up on your requests.
            </p>
          </div>
        </div>
        <SignInForm />
      </div>
    </main>
  )
}
