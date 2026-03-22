import { z } from 'zod';
import { ValidationError } from './error-handler';

declare const require: any;

// Common validation schemas
export const discordIdSchema = z.string().regex(/^\d{17,19}$/, 'Invalid Discord ID format');

export const guildIdSchema = discordIdSchema;
export const userIdSchema = discordIdSchema;
export const channelIdSchema = discordIdSchema;
export const roleIdSchema = discordIdSchema;
export const messageIdSchema = discordIdSchema;

export const durationSchema = z.number().int().min(1).max(40320); // 1 minute to 4 weeks

export const reasonSchema = z.string()
  .min(1, 'Reason cannot be empty')
  .max(1000, 'Reason too long (max 1000 characters)')
  .regex(/^[^<>"'`]*$/, 'Reason contains invalid characters');

export const infractionTypeSchema = z.enum(['warn', 'timeout', 'kick', 'ban']);

export const ticketPrioritySchema = z.enum(['low', 'normal', 'high', 'urgent']);

export const levelSchema = z.number().int().min(0).max(1000);

export const xpSchema = z.number().int().min(0).max(1000000);

// Command validation schemas
export const warnCommandSchema = z.object({
  user: userIdSchema,
  reason: reasonSchema,
});

export const timeoutCommandSchema = z.object({
  user: userIdSchema,
  reason: reasonSchema,
  duration: durationSchema,
});

export const kickCommandSchema = z.object({
  user: userIdSchema,
  reason: reasonSchema,
});

export const banCommandSchema = z.object({
  user: userIdSchema,
  reason: reasonSchema,
  deleteDays: z.number().int().min(0).max(7).optional(),
});

export const unbanCommandSchema = z.object({
  userId: userIdSchema,
  reason: reasonSchema,
});

export const infractionsCommandSchema = z.object({
  user: userIdSchema,
});

// Configuration validation schemas
export const moderationConfigSchema = z.object({
  logChannelId: channelIdSchema.optional(),
  modRoleId: roleIdSchema.optional(),
  autoModEnabled: z.boolean(),
  strictMode: z.boolean(),
  warnThreshold: z.number().int().min(1).max(10),
  timeoutThreshold: z.number().int().min(1).max(20),
  kickThreshold: z.number().int().min(1).max(30),
  banThreshold: z.number().int().min(1).max(50),
});

export const ticketConfigSchema = z.object({
  categoryId: channelIdSchema.optional(),
  logChannelId: channelIdSchema.optional(),
  archiveChannelId: channelIdSchema.optional(),
  transcriptEnabled: z.boolean(),
  autoCloseEnabled: z.boolean(),
  autoCloseAfter: z.number().int().min(5).max(1440), // 5 minutes to 24 hours
  maxTicketsPerUser: z.number().int().min(1).max(10),
  cooldownMinutes: z.number().int().min(0).max(60),
});

export const levelConfigSchema = z.object({
  enabled: z.boolean(),
  messageXpEnabled: z.boolean(),
  voiceXpEnabled: z.boolean(),
  xpPerMessage: z.number().int().min(1).max(100),
  xpPerMinute: z.number().int().min(1).max(50),
  maxXpPerDay: z.number().int().min(100).max(10000),
  cooldownMs: z.number().int().min(1000).max(300000), // 1 second to 5 minutes
  levelUpChannelId: channelIdSchema.optional(),
});

export const automodConfigSchema = z.object({
  enabled: z.boolean(),
  filterSpam: z.boolean(),
  filterInvites: z.boolean(),
  filterLinks: z.boolean(),
  filterCaps: z.boolean(),
  filterZalgo: z.boolean(),
  filterDuplicates: z.boolean(),
  spamThreshold: z.number().int().min(1).max(20),
  spamWindow: z.number().int().min(1000).max(30000), // 1 second to 30 seconds
  capsThreshold: z.number().int().min(50).max(100), // percentage
  mentionThreshold: z.number().int().min(1).max(20),
  exemptRoles: z.array(roleIdSchema),
  exemptChannels: z.array(channelIdSchema),
  logChannelId: channelIdSchema.optional(),
});

// Validation helper functions
export class Validator {
  static validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
    try {
      return schema.parse(data);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        const message = error.errors.map((err: any) => `${err.path.join('.')}: ${err.message}`).join(', ');
        throw new ValidationError(`Validation failed: ${message}`, { errors: error.errors });
      }
      throw error;
    }
  }

  static validateAsync<T>(schema: z.ZodSchema<T>, data: unknown): Promise<T> {
    return schema.parseAsync(data).catch((error: any) => {
      if (error instanceof z.ZodError) {
        const message = error.errors.map((err: any) => `${err.path.join('.')}: ${err.message}`).join(', ');
        throw new ValidationError(`Validation failed: ${message}`, { errors: error.errors });
      }
      throw error;
    });
  }

  static isValidDiscordId(id: string): boolean {
    return discordIdSchema.safeParse(id).success;
  }

  static isValidDuration(duration: number): boolean {
    return durationSchema.safeParse(duration).success;
  }

  static sanitizeReason(reason: string): string {
    return reason.trim()
      .replace(/[<>\"'`]/g, '') // Remove potentially dangerous characters
      .slice(0, 1000); // Limit length
  }

  static sanitizeString(input: string, maxLength: number = 1000): string {
    return input.trim()
      .replace(/[<>\"'`]/g, '')
      .slice(0, maxLength);
  }

  static validatePagination(page: number, limit: number): { page: number; limit: number } {
    const validatedPage = Math.max(1, Math.min(page, 100));
    const validatedLimit = Math.max(1, Math.min(limit, 100));
    
    return { page: validatedPage, limit: validatedLimit };
  }

  static validateDateRange(startDate?: Date, endDate?: Date): { startDate?: Date; endDate?: Date } {
    const now = new Date();
    
    let validStartDate = startDate;
    let validEndDate = endDate;

    if (startDate && startDate > now) {
      validStartDate = now;
    }

    if (endDate && endDate > now) {
      validEndDate = now;
    }

    if (validStartDate && validEndDate && validStartDate > validEndDate) {
      validEndDate = validStartDate;
    }

    return { startDate: validStartDate || undefined, endDate: validEndDate || undefined };
  }
}

// Decorator for validation
export function Validate(schema: z.ZodSchema<any>, _target: any, propertyKey: string, descriptor: PropertyDescriptor) {
  const originalMethod = descriptor.value;

  descriptor.value = function (...args: any[]) {
    try {
      // Validate arguments based on schema
      if (schema) {
        Validator.validate(schema, args[0]);
      }
      
      return originalMethod.apply(this, args);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ValidationError(`Validation failed for ${propertyKey}`);
    }
  };

  return descriptor;
}

// Async validation decorator
export function ValidateAsync(schema: z.ZodSchema<any>, _target: any, propertyKey: string, descriptor: PropertyDescriptor) {
  const originalMethod = descriptor.value;

  descriptor.value = async function (...args: any[]) {
    try {
      // Validate arguments based on schema
      if (schema) {
        await Validator.validateAsync(schema, args[0]);
      }
      
      return await originalMethod.apply(this, args);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ValidationError(`Validation failed for ${propertyKey}`);
    }
  };

  return descriptor;
}
