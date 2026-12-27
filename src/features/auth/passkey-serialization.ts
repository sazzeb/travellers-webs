// Older Safari and Android browsers can support WebAuthn without its JSON helpers.
export function decodeBase64Url(text: string) {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    .buffer;
}

function encodeBase64Url(bytes: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function credentialDescriptor(item: PublicKeyCredentialDescriptorJSON) {
  return {
    ...item,
    id: decodeBase64Url(item.id),
    transports: item.transports as AuthenticatorTransport[] | undefined,
  };
}

export function serializeCredential(key: PublicKeyCredential): PublicKeyCredentialJSON {
  if (key.toJSON) return key.toJSON();
  const response = key.response;
  return {
    id: key.id,
    rawId: encodeBase64Url(key.rawId),
    type: 'public-key',
    clientExtensionResults: key.getClientExtensionResults(),
    response: {
      clientDataJSON: encodeBase64Url(response.clientDataJSON),
      ...('attestationObject' in response
        ? {
            attestationObject: encodeBase64Url(
              (response as AuthenticatorAttestationResponse).attestationObject,
            ),
          }
        : {
            authenticatorData: encodeBase64Url(
              (response as AuthenticatorAssertionResponse).authenticatorData,
            ),
            signature: encodeBase64Url((response as AuthenticatorAssertionResponse).signature),
            userHandle: (response as AuthenticatorAssertionResponse).userHandle
              ? encodeBase64Url((response as AuthenticatorAssertionResponse).userHandle!)
              : undefined,
          }),
    },
  } as PublicKeyCredentialJSON;
}
