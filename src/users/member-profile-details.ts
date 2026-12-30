import { BadRequestException } from '@nestjs/common';

export interface MemberProfileDetailsInput {
  dateOfBirth?: string;
  guardianConsent?: boolean;
  guardianName?: string;
  guardianEmail?: string;
}

export interface ValidMemberProfileDetails {
  dateOfBirth: string;
  guardianName: string | null;
  guardianEmail: string | null;
  guardianConsentAt: Date | null;
}

export function validateMemberProfileDetails(
  input: MemberProfileDetailsInput,
  today = new Date(),
): ValidMemberProfileDetails {
  if (!input.dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth)) {
    throw new BadRequestException('Date of birth must be an ISO date.');
  }

  const birthDate = new Date(`${input.dateOfBirth}T00:00:00.000Z`);
  if (
    Number.isNaN(birthDate.getTime()) ||
    birthDate.toISOString().slice(0, 10) !== input.dateOfBirth
  ) {
    throw new BadRequestException(
      'Date of birth must be a valid calendar date.',
    );
  }

  let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
  const birthdayHasPassed =
    today.getUTCMonth() > birthDate.getUTCMonth() ||
    (today.getUTCMonth() === birthDate.getUTCMonth() &&
      today.getUTCDate() >= birthDate.getUTCDate());
  if (!birthdayHasPassed) age -= 1;
  if (age < 0)
    throw new BadRequestException('Date of birth cannot be in the future.');

  const isMinor = age < 18;
  const guardianName = input.guardianName?.trim();
  const guardianEmail = input.guardianEmail?.trim().toLowerCase();
  if (isMinor && (!input.guardianConsent || !guardianName || !guardianEmail)) {
    throw new BadRequestException(
      'Members under 18 need guardian consent, name, and email.',
    );
  }

  return {
    dateOfBirth: input.dateOfBirth,
    guardianName: isMinor ? (guardianName ?? null) : null,
    guardianEmail: isMinor ? (guardianEmail ?? null) : null,
    guardianConsentAt: isMinor ? today : null,
  };
}
