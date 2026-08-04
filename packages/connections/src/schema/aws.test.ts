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
import { AwsConnectionType } from './aws';

const account = (accountId: string) => ({
  method: 'account' as const,
  title: 'Account',
  accountId,
  roleName: 'my-role',
});

const mainAccount = {
  method: 'mainAccount' as const,
  title: 'Main Account',
};

describe('AwsConnectionType', () => {
  describe('matchAuth', () => {
    it('selects the account matching the account ID', () => {
      const first = account('111111111111');
      const second = account('222222222222');

      expect(
        AwsConnectionType.matchAuth?.([first, mainAccount, second], {
          accountId: '222222222222',
        }),
      ).toBe(second);
    });

    it('selects the account matching the ARN account number', () => {
      const first = account('111111111111');
      const second = account('222222222222');

      expect(
        AwsConnectionType.matchAuth?.([first, second], {
          arn: 'arn:aws:iam::111111111111:role/some-role',
        }),
      ).toBe(first);
    });

    it('falls back to the main account when no account matches', () => {
      const first = account('111111111111');

      expect(
        AwsConnectionType.matchAuth?.([first, mainAccount], {
          accountId: '999999999999',
        }),
      ).toBe(mainAccount);
      expect(AwsConnectionType.matchAuth?.([first, mainAccount], {})).toBe(
        mainAccount,
      );
      expect(
        AwsConnectionType.matchAuth?.([first, mainAccount], {
          arn: 'arn:aws:s3:::my-bucket',
        }),
      ).toBe(mainAccount);
    });

    it('rejects malformed ARNs instead of falling back', () => {
      expect(() =>
        AwsConnectionType.matchAuth?.([mainAccount], {
          arn: 'not-an-arn',
        }),
      ).toThrow(/Invalid ARN "not-an-arn"/);
    });

    it('returns undefined when nothing matches and there is no main account', () => {
      expect(
        AwsConnectionType.matchAuth?.([account('111111111111')], {
          accountId: '999999999999',
        }),
      ).toBeUndefined();
    });
  });

  describe('auth method schemas', () => {
    const accountSchema = AwsConnectionType.authMethods.find(
      m => m.method === 'account',
    )!.configSchema;
    const mainAccountSchema = AwsConnectionType.authMethods.find(
      m => m.method === 'mainAccount',
    )!.configSchema;

    it('accepts valid account credential combinations', () => {
      expect(() =>
        accountSchema.parse({
          accountId: '111111111111',
          accessKeyId: 'key',
          secretAccessKey: 'secret',
        }),
      ).not.toThrow();
      expect(() =>
        accountSchema.parse({
          accountId: '111111111111',
          roleName: 'my-role',
          externalId: 'external-id',
          region: 'eu-west-1',
          partition: 'aws',
        }),
      ).not.toThrow();
      expect(() =>
        accountSchema.parse({
          accountId: '111111111111',
          roleName: 'my-role',
          webIdentityTokenFile: '/token',
        }),
      ).not.toThrow();
      expect(() =>
        accountSchema.parse({ accountId: '111111111111', profile: 'default' }),
      ).not.toThrow();
    });

    it('rejects invalid account credential combinations', () => {
      const base = { accountId: '111111111111' };
      expect(() =>
        accountSchema.parse({ ...base, accessKeyId: 'key' }),
      ).toThrow(/Invalid configuration for auth method "account"/);
      expect(() =>
        accountSchema.parse({ ...base, secretAccessKey: 'secret' }),
      ).toThrow();
      expect(() =>
        accountSchema.parse({
          ...base,
          profile: 'default',
          accessKeyId: 'key',
          secretAccessKey: 'secret',
        }),
      ).toThrow();
      expect(() =>
        accountSchema.parse({ ...base, profile: 'default', roleName: 'role' }),
      ).toThrow();
      expect(() =>
        accountSchema.parse({ ...base, externalId: 'external-id' }),
      ).toThrow();
      expect(() =>
        accountSchema.parse({ ...base, region: 'eu-west-1' }),
      ).toThrow();
      expect(() =>
        accountSchema.parse({ ...base, partition: 'aws' }),
      ).toThrow();
      expect(() =>
        accountSchema.parse({ ...base, webIdentityTokenFile: '/token' }),
      ).toThrow();
      expect(() =>
        accountSchema.parse({
          ...base,
          roleName: 'role',
          webIdentityTokenFile: '/token',
          externalId: 'external-id',
        }),
      ).toThrow();
    });

    it('validates main account credential combinations', () => {
      expect(() =>
        mainAccountSchema.parse({
          accessKeyId: 'key',
          secretAccessKey: 'secret',
          region: 'eu-west-1',
        }),
      ).not.toThrow();
      expect(() => mainAccountSchema.parse({})).not.toThrow();
      expect(() => mainAccountSchema.parse({ accessKeyId: 'key' })).toThrow(
        /Invalid configuration for auth method "mainAccount"/,
      );
      expect(() =>
        mainAccountSchema.parse({
          profile: 'default',
          accessKeyId: 'key',
          secretAccessKey: 'secret',
        }),
      ).toThrow();
    });

    it('emits JSON schemas despite the credential refinements', () => {
      expect(accountSchema.schema().schema).toMatchObject({
        type: 'object',
        required: ['accountId'],
      });
      expect(mainAccountSchema.schema().schema).toMatchObject({
        type: 'object',
      });
    });
  });
});
