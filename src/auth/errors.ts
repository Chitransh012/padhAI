// Turns Amplify / Cognito errors into messages a student can act on.

export function errorName(err: unknown): string {
  return err instanceof Error ? err.name : ''
}

export function authErrorMessage(err: unknown): string {
  const name = errorName(err)
  const message = err instanceof Error ? err.message : ''

  switch (name) {
    case 'NotAuthorizedException':
      if (/attempts exceeded/i.test(message)) {
        return 'Too many failed attempts. Wait a few minutes, or reset your password.'
      }
      return 'Incorrect email or password. Check them and try again.'
    case 'UserNotFoundException':
      return 'We couldn’t find an account with that email. Check it, or create an account.'
    case 'UserNotConfirmedException':
      return 'Your email isn’t verified yet. Enter the code we emailed you.'
    case 'UsernameExistsException':
      return 'An account with this email already exists. Sign in instead.'
    case 'CodeMismatchException':
      return 'That code isn’t right. Check the latest email from padhAI and try again.'
    case 'ExpiredCodeException':
      return 'This code has expired. Use “Resend code” to get a new one.'
    case 'InvalidPasswordException':
      return 'That password is too weak. Use at least 8 characters, including a number.'
    case 'InvalidParameterException':
      if (/password/i.test(message)) {
        return 'That password is too weak. Use at least 8 characters, including a number.'
      }
      if (/verified email/i.test(message)) {
        return 'This email was never verified, so the password can’t be reset. Create the account again to get a new code.'
      }
      return 'Some details aren’t valid. Check the form and try again.'
    case 'LimitExceededException':
    case 'TooManyRequestsException':
    case 'TooManyFailedAttemptsException':
      return 'Too many attempts. Please wait a few minutes and try again.'
    case 'CodeDeliveryFailureException':
      return 'We couldn’t send the code email. Check the address and try again.'
    case 'NetworkError':
      return 'Can’t reach padhAI. Check your internet connection and try again.'
    case 'UserAlreadyAuthenticatedException':
      return 'You’re already signed in.'
    default:
      console.error('Unhandled auth error', err)
      return 'Something went wrong. Please try again.'
  }
}
