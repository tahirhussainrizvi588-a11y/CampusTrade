import { assertSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type { ReportTargetType } from '@/src/types/database';

export async function createReport(payload: {
  reporterId: string;
  targetType: ReportTargetType;
  targetProductId?: string | null;
  targetUserId?: string | null;
  reason: string;
  details: string;
}): Promise<void> {
  assertSupabaseConfigured();
  const { error } = await supabase.from('reports').insert({
    reporter_id: payload.reporterId,
    target_type: payload.targetType,
    target_product_id: payload.targetType === 'product' ? payload.targetProductId : null,
    target_user_id: payload.targetType === 'user' ? payload.targetUserId : null,
    reason: payload.reason.trim(),
    details: payload.details.trim(),
  });
  if (error) throw error;
}
