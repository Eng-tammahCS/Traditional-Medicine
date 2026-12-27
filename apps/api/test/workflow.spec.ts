import 'reflect-metadata';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import {
  AuditAction, KnowledgeItemStatus as S, ReviewDecision as D, RoleCode as R,
} from '@traditional-medicine/shared';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateItemDto, UpdateItemDto } from '../src/knowledge-items/item.dto';
import {
  Command, planTransition, requirePreparation, requireSafetyAccess, requireSubmissionData, visibleTo,
} from '../src/knowledge-items/workflow';

const author = { id: 'author', role: R.RESEARCHER };
const manager = { id: 'manager', role: R.CONTENT_MANAGER };
const reviewer = { id: 'reviewer', role: R.SCIENTIFIC_REVIEWER };
const health = { id: 'health', role: R.HEALTH_SPECIALIST };
const item = (status: S) => ({ status, authorId: author.id });
const reason = 'تحديث بيانات المصدر';

describe('Knowledge item state machine', () => {
  // Independent of the shared transition table so a change in the contract is detected.
  const transitions: [S, Command, S, R[], AuditAction][] = [
    [S.DRAFT, { kind: 'submit' }, S.IN_REVIEW, [R.RESEARCHER, R.CONTENT_MANAGER], AuditAction.ITEM_SUBMITTED],
    [S.NEEDS_REVISION, { kind: 'submit' }, S.IN_REVIEW, [R.RESEARCHER, R.CONTENT_MANAGER], AuditAction.ITEM_SUBMITTED],
    [S.IN_REVIEW, { kind: 'review', decision: D.APPROVE }, S.APPROVED, [R.SCIENTIFIC_REVIEWER], AuditAction.ITEM_REVIEW_DECIDED],
    [S.IN_REVIEW, { kind: 'review', decision: D.REQUEST_REVISION, notes: reason }, S.NEEDS_REVISION, [R.SCIENTIFIC_REVIEWER], AuditAction.ITEM_REVIEW_DECIDED],
    [S.IN_REVIEW, { kind: 'review', decision: D.REJECT, notes: reason }, S.REJECTED, [R.SCIENTIFIC_REVIEWER], AuditAction.ITEM_REVIEW_DECIDED],
    [S.APPROVED, { kind: 'publish' }, S.PUBLISHED, [R.CONTENT_MANAGER], AuditAction.ITEM_PUBLISHED],
    [S.APPROVED, { kind: 'return', reason }, S.IN_REVIEW, [R.CONTENT_MANAGER], AuditAction.ITEM_RETURNED_TO_REVIEW],
    [S.PUBLISHED, { kind: 'return', reason }, S.IN_REVIEW, [R.CONTENT_MANAGER], AuditAction.ITEM_RETURNED_TO_REVIEW],
    [S.APPROVED, { kind: 'archive', reason }, S.ARCHIVED, [R.CONTENT_MANAGER, R.SYSTEM_ADMIN], AuditAction.ITEM_ARCHIVED],
    [S.PUBLISHED, { kind: 'archive', reason }, S.ARCHIVED, [R.CONTENT_MANAGER, R.SYSTEM_ADMIN], AuditAction.ITEM_ARCHIVED],
  ];

  it.each(transitions)('only authorized roles can move %s via %o to %s', (from, command, to, roles, action) => {
    for (const role of Object.values(R)) {
      const actor = role === R.RESEARCHER ? author : { role, id: 'other' };
      const run = () => planTransition(item(from), actor, command);
      if (roles.includes(role)) expect(run()).toMatchObject({ to, action });
      else expect(run).toThrow(ForbiddenException);
    }
  });

  it.each(Object.values(S))('rejects commands outside the allowed paths for %s', status => {
    const permitted = transitions.filter(([from]) => from === status).map(([, cmd]) => cmd.kind);
    for (const [, command, , roles] of transitions) {
      if (permitted.includes(command.kind)) continue;
      const actor = roles[0] === R.RESEARCHER ? author : { role: roles[0], id: 'other' };
      expect(() => planTransition(item(status), actor, command)).toThrow(ConflictException);
    }
  });

  it('applies the same visibility rules to internal item details and attachments', () => {
    expect(visibleTo(author)).toEqual({ authorId: author.id });
    expect(visibleTo(reviewer)).toEqual({ status: { not: S.DRAFT } });
    expect(visibleTo(health)).toEqual(visibleTo(reviewer));
    expect(visibleTo(manager)).toEqual({});
    expect(() => visibleTo({ id: 'guest', role: 'VISITOR' as R })).toThrow(ForbiddenException);
  });

  it('prevents another researcher from submitting or editing a draft', () => {
    const stranger = { ...author, id: 'other-author' };
    expect(() => planTransition(item(S.DRAFT), stranger, { kind: 'submit' })).toThrow(ForbiddenException);
    expect(() => requirePreparation(item(S.DRAFT), stranger)).toThrow(ForbiddenException);
  });

  it('blocks self-review even after a role change', () => {
    expect(() => planTransition(item(S.IN_REVIEW), { ...reviewer, id: author.id },
      { kind: 'review', decision: D.APPROVE })).toThrow(ForbiddenException);
  });

  it.each([D.REJECT, D.REQUEST_REVISION])('requires notes for %s', decision => {
    for (const notes of [undefined, '   \n', 'ـ', '\u200c\u200f', ' َ ُ ']) {
      expect(() => planTransition(item(S.IN_REVIEW), reviewer, { kind: 'review', decision, notes }))
        .toThrow(BadRequestException);
    }
  });

  it.each([S.APPROVED, S.PUBLISHED])('requires a reason to return or archive %s', status => {
    for (const kind of ['return', 'archive'] as const) {
      expect(() => planTransition(item(status), manager, { kind, reason: '  ' })).toThrow(BadRequestException);
    }
  });

  it('locks content during review, allowing safety specialists to add warnings', () => {
    expect(() => requirePreparation(item(S.IN_REVIEW), author)).toThrow(ConflictException);
    expect(() => requireSafetyAccess(item(S.IN_REVIEW), author)).toThrow(ForbiddenException);
    expect(() => requireSafetyAccess(item(S.IN_REVIEW), reviewer)).not.toThrow();
    expect(() => requireSafetyAccess(item(S.IN_REVIEW), health)).not.toThrow();
    expect(() => requireSafetyAccess(item(S.PUBLISHED), health)).toThrow(ConflictException);
    expect(() => requireSafetyAccess(item(S.DRAFT), health)).toThrow(ForbiddenException);
  });
});

describe('Submission gate and item DTOs', () => {
  const complete = { title: 'عنوان', description: 'وصف', primaryCategoryId: 'category' };
  const options = { whitelist: true, forbidNonWhitelisted: true };

  it('accepts a partial draft and requires all four fields at submission', () => {
    expect(validateSync(plainToInstance(CreateItemDto, { title: complete.title }), options)).toEqual([]);
    expect(() => requireSubmissionData(complete, 1)).not.toThrow();
    expect(() => requireSubmissionData(complete, 0)).toThrow(BadRequestException);
    for (const missing of [{ title: ' ' }, { description: null }, { description: 'ـ' }, { description: '\u200c\u200f' }, { primaryCategoryId: null }]) {
      expect(() => requireSubmissionData({ ...complete, ...missing }, 1)).toThrow(BadRequestException);
    }
  });

  it('validates partial edits and rejects status, ownership or version injection', () => {
    const clear = { description: null, sourceIds: [], keywords: [], subcategoryId: null };
    expect(validateSync(plainToInstance(UpdateItemDto, clear), options)).toEqual([]);
    for (const bad of [
      { title: null }, { title: '  ' }, { title: '\u200c\u200f' }, { keywords: ['ـ'] }, { sourceIds: null }, { keywords: [' '] },
      { status: S.PUBLISHED }, { authorId: 'other' }, { version: 99 }, { isIncomplete: 'false' },
    ]) {
      expect(validateSync(plainToInstance(UpdateItemDto, bad), options)).not.toHaveLength(0);
    }
  });
});
