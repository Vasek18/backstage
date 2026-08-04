/*
 * Copyright 2026 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import { InputError } from '@backstage/errors';
import { createConnectionType } from '../system/createConnectionType';
import { z } from 'zod/v4';

// The account number is the fifth colon-separated segment of an ARN, e.g.
// arn:aws:iam::123456789012:role/my-role. Some ARNs (e.g. S3) leave the
// segment empty, in which case no account can be derived and the main
// account applies. Malformed ARNs are rejected rather than silently
// resolving to the main account's credentials.
function accountIdFromArn(arn: string): string | undefined {
  const parts = arn.split(':');
  if (parts.length < 6 || parts[0] !== 'arn') {
    throw new InputError(`Invalid ARN "${arn}" in connection lookup`);
  }
  return parts[4] || undefined;
}

/** @public */
export const AwsConnectionType = createConnectionType({
  type: 'aws',
  title: 'AWS',
  lookupStrategy: 'aws',
  configSchema: z.object({}),
  authMethods: [
    {
      method: 'account',
      title: 'Account',
      configSchema: z
        .object({
          accountId: z.string(),
          accessKeyId: z.string().optional(),
          secretAccessKey: z.string().optional(),
          profile: z.string().optional(),
          roleName: z.string().optional(),
          partition: z.string().optional(),
          region: z.string().optional(),
          externalId: z.string().optional(),
          webIdentityTokenFile: z.string().optional(),
        })
        .refine(v => !v.accessKeyId === !v.secretAccessKey, {
          error:
            'accessKeyId and secretAccessKey must be specified together, but only one was provided',
        })
        .refine(v => !(v.profile && v.accessKeyId), {
          error:
            'profile and static credentials are mutually exclusive, but both were provided',
        })
        .refine(v => !(v.profile && v.roleName), {
          error:
            'profile and roleName are mutually exclusive, but both were provided',
        })
        .refine(v => !(v.externalId && !v.roleName), {
          error: 'externalId requires a roleName to be provided',
        })
        .refine(v => !(v.region && !v.roleName), {
          error: 'region requires a roleName to be provided',
        })
        .refine(v => !(v.partition && !v.roleName), {
          error: 'partition requires a roleName to be provided',
        })
        .refine(v => !(v.webIdentityTokenFile && !v.roleName), {
          error: 'webIdentityTokenFile requires a roleName to be provided',
        })
        .refine(v => !(v.webIdentityTokenFile && v.accessKeyId), {
          error:
            'webIdentityTokenFile and static credentials are mutually exclusive, but both were provided',
        })
        .refine(v => !(v.webIdentityTokenFile && v.profile), {
          error:
            'webIdentityTokenFile and profile are mutually exclusive, but both were provided',
        })
        .refine(v => !(v.webIdentityTokenFile && v.externalId), {
          error:
            'webIdentityTokenFile and externalId are mutually exclusive; AssumeRoleWithWebIdentity does not support external IDs',
        }),
    },
    {
      method: 'mainAccount',
      title: 'Main Account',
      configSchema: z
        .object({
          accessKeyId: z.string().optional(),
          secretAccessKey: z.string().optional(),
          profile: z.string().optional(),
          region: z.string().optional(),
        })
        .refine(v => !v.accessKeyId === !v.secretAccessKey, {
          error:
            'accessKeyId and secretAccessKey must be specified together, but only one was provided',
        })
        .refine(v => !(v.profile && v.accessKeyId), {
          error:
            'profile and static credentials are mutually exclusive, but both were provided',
        }),
    },
  ],
  matchAuth: (authMethods, params) => {
    const accountId =
      params.accountId ??
      (params.arn ? accountIdFromArn(params.arn) : undefined);

    if (accountId) {
      const account = authMethods.find(
        a => a.method === 'account' && a.accountId === accountId,
      );
      if (account) {
        return account;
      }
    }

    return authMethods.find(a => a.method === 'mainAccount');
  },
});
