import { sql } from 'drizzle-orm';
export const jobs = sql`select id,user_id,request_id,credits,status,created_at,completed_at,
(case method when 'description' then '描述生成' when 'image' then '平面图生成' when 'photo' then '照片提取' else method end)||case resolution when 1024 then ' 1K' else ' 2K' end as feature
from texture_generation`;
export const falJobs = sql`select request_id,created_at from texture_generation`;
