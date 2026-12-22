import { ErrorState, SignInPanel } from '@news-reader/ui';
import type { ConnectionState } from '../auth/useConnection';
import type { AppState } from '../shell/AppContext';
import { useSignIn } from './useSignIn';

function Panel({ reader, invited }: { reader: ConnectionState; invited?: string }) {
  const props = useSignIn(reader, invited);
  return (
    <SignInPanel
      {...props}
      onGoogle={() => void props.onGoogle()}
      onSend={() => void props.onSend()}
      onSendAgain={() => void props.onSendAgain()}
      onVerify={() => void props.onVerify()}
    />
  );
}

/** The sign-in block, or the configuration error in its place (FR-018). */
export function SignInArea({ app, invited }: { app: AppState; invited?: string }) {
  if (app.kind === 'error') {
    return (
      <div role="alert">
        <ErrorState title="News reader isn’t set up" body={app.message} />
      </div>
    );
  }
  return <Panel reader={app.reader} invited={invited} />;
}
