-- ============================================================================
-- «تعيين كلمة سر» لأمين — دالة سيرفر واحدة
-- ملف واحد يتلصق مرة واحدة في Supabase > SQL Editor > Run.
--
-- اللي بيعمله:
--   ١) بينشئ دالة public.amin_set_pw(p_email, p_password) — الأمين بيكتب كلمة سر
--      جديدة لحساب أمين تاني، والدالة بتحفظها على حساب الدخول بتاعه على طول.
--      مفيش إيميل ولا لينك استعادة في الطريق (البريد بيموت من غير ما حد ياخد باله،
--      والأمين بيبعت الكلمة بنفسه زي ما بيعمل مع الخدام).
--   ٢) الحماية كلها على السيرفر:
--      - لازم اللي بيناديها يكون أمين نشط (is_amin()).
--      - اللي بيتعمله كلمة السر لازم يكون أمين نشط في جدول amins — أي إيميل تاني بيترفض.
--      - الكلمة ٨ أحرف على الأقل.
--      - لازم يكون فيه حساب دخول بالإيميل ده؛ لو مفيش بترجع no_account (مش بتعمل حساب).
--      - لو الحساب لسه مش متأكد، بيتأكد في نفس اللحظة (الأمين بيدّي الكلمة بإيده).
--      - كل عملية بتتسجل في admin_audit (مين عملها، لمين، وامتى).
--   ٣) الدالة مش بتشيل أمين ولا بتغيّر صلاحيات ولا بتلمس جدول amins —
--      قفل «مينفعش يتشال آخر أمين» وموافقة الأمين التاني على الإضافة/الشيل زي ما هم.
--
-- إضافي بالكامل: مابيمسحش ولا بيغيّر أي حاجة موجودة. لو الملف ما اتشغّلش:
-- صفحة «الأمناء والصلاحيات» هتفضل زي ما هي، وزرار «تعيين كلمة سر» هيرجّع خطأ
-- «Could not find the function public.amin_set_pw».
--
-- الرجوع للخلف: drop function if exists public.amin_set_pw(text, text);
-- ============================================================================

create or replace function public.amin_set_pw(p_email text, p_password text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $fn$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_pass  text := coalesce(p_password, '');
  v_uid   uuid;
  v_pgc   text;
begin
  -- ١) اللي بينادي لازم يكون أمين نشط
  if not public.is_amin() then
    return 'not_amin';
  end if;

  -- ٢) الكلمة الجديدة
  if char_length(v_pass) < 8 then
    return 'weak';
  end if;

  -- ٣) اللي بيتعمله كلمة السر لازم يكون أمين نشط (مش أي إيميل)
  if v_email = '' or not exists (
    select 1 from public.amins a where a.active and lower(a.email) = v_email
  ) then
    return 'not_amin_target';
  end if;

  -- ٤) لازم يكون له حساب دخول أصلاً — الدالة مش بتعمل حسابات
  select u.id into v_uid from auth.users u where lower(u.email) = v_email limit 1;
  if v_uid is null then
    return 'no_account';
  end if;

  -- ٥) تشفير الكلمة: bcrypt زي ما سوبابيز بيخزّن. بنلاقي مكان pgcrypto
  --    (public أو extensions) عشان الملف يشتغل في المشروع ده من غير تخمين.
  select n.nspname into v_pgc
  from pg_extension e join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pgcrypto';
  if v_pgc is null then
    return 'no_pgcrypto';
  end if;

  execute format(
    'update auth.users
        set encrypted_password = %I.crypt($1, %I.gen_salt(%L)),
            email_confirmed_at = coalesce(email_confirmed_at, now()),
            updated_at = now()
      where id = $2',
    v_pgc, v_pgc, 'bf'
  ) using v_pass, v_uid;

  -- ٦) سجل: مين عمل إيه
  insert into public.admin_audit (actor, action, target, detail)
  values (
    coalesce(auth.jwt() ->> 'email', 'system'),
    'amin_set_pw',
    v_email,
    jsonb_build_object('by', auth.jwt() ->> 'email', 'at', now())
  );

  return 'ok';
end
$fn$;

-- الأمين بس اللي يقدر يناديها (والفحص جوه الدالة كمان)
revoke all on function public.amin_set_pw(text, text) from public;
revoke all on function public.amin_set_pw(text, text) from anon;
grant execute on function public.amin_set_pw(text, text) to authenticated;

-- للتأكيد بعد التشغيل (اختياري — بترجع صف واحد لو الدالة اتشغلت):
-- select proname, pg_get_function_identity_arguments(oid) from pg_proc where proname = 'amin_set_pw';
