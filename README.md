# AI Virtual Try-On Studio

基于 Next.js、Supabase 和 PearAPI 的 AI 商品换装工作台。

## 本地配置

1. 复制 `.env.example` 为 `.env.local`，填写 Supabase 与 PearAPI 环境变量。
2. 在 Supabase SQL Editor 中完整执行 [`supabase/schema.sql`](./supabase/schema.sql)。
3. 在 Supabase Auth 的 URL Configuration 中添加本地回调地址：

```text
http://127.0.0.1:3000/auth/callback
http://localhost:3000/auth/callback
```

4. 启动项目：

```bash
npm run dev
```

访问 `http://127.0.0.1:3000/login`，通过邮箱 Magic Link 登录。

## 管理员手动加积分

新用户默认积分为 0。可在 Supabase SQL Editor 中执行以下 SQL：

```sql
begin;

update public.profiles
set credits = credits + 50
where email = 'user@example.com';

insert into public.credit_transactions (user_id, type, amount, reason)
select id, 'admin_grant', 50, '管理员手动充值'
from public.profiles
where email = 'user@example.com';

commit;
```

## 安全边界

- 浏览器只提交 `suda-tryon-2k` 或 `suda-tryon-4k`。
- PearAPI Key、Supabase service role、第三方模型映射和隐藏提示词只在服务端使用。
- 生成前原子预留积分，生成后按成功图片数结算，失败图片对应积分自动退回。
- 用户只能通过 RLS 读取自己的 profile、积分流水和生成历史。
