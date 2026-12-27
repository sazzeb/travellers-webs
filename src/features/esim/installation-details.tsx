import { type EsimInstallation } from './carrier';

export function InstallationDetails({ details }: { details: EsimInstallation }) {
  return (
    <div className="sim-offer">
      <strong>Private installation details</strong>
      <small>Use only on your phone. Never share this code.</small>
      {details.appleInstallUrl && (
        <a href={details.appleInstallUrl} referrerPolicy="no-referrer">
          Install on iPhone →
        </a>
      )}
      {details.androidInstallUrl && (
        <a href={details.androidInstallUrl} referrerPolicy="no-referrer">
          Install on Android →
        </a>
      )}
      {details.matchingId && (
        <>
          <p>SM-DP+ address: {details.smdpAddress}</p>
          <p>Activation code: {details.matchingId}</p>
        </>
      )}
    </div>
  );
}
