-- Gaveta fechada para as cópias leves dos vídeos em revisão (Studio de produção, 04/12/2026).
-- JÁ RODADO no Supabase em 04/12/2026 (com o ok do Joel), pela conversa. Fica aqui de registro.
-- Só o dono entra (a mesma regra da app_data: public.eh_o_joel(), criada em supabase-login-regras.sql do Oink).
-- Nada é público: o app pede um endereço assinado, que vale 1 hora, para tocar cada vídeo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studio-revisao', 'studio-revisao', false, 52428800, array['video/mp4'])
on conflict (id) do nothing;

create policy "joel le os videos da revisao" on storage.objects
  for select to authenticated using (bucket_id = 'studio-revisao' and public.eh_o_joel());
create policy "joel poe videos da revisao" on storage.objects
  for insert to authenticated with check (bucket_id = 'studio-revisao' and public.eh_o_joel());
create policy "joel troca videos da revisao" on storage.objects
  for update to authenticated using (bucket_id = 'studio-revisao' and public.eh_o_joel()) with check (bucket_id = 'studio-revisao' and public.eh_o_joel());
create policy "joel apaga videos da revisao" on storage.objects
  for delete to authenticated using (bucket_id = 'studio-revisao' and public.eh_o_joel());

-- DESFAZER (apaga a gaveta e as regras; os vídeos de verdade continuam no Mac):
-- drop policy "joel le os videos da revisao" on storage.objects;
-- drop policy "joel poe videos da revisao" on storage.objects;
-- drop policy "joel troca videos da revisao" on storage.objects;
-- drop policy "joel apaga videos da revisao" on storage.objects;
-- (esvaziar a gaveta pelo painel do Supabase › Storage, e então) delete from storage.buckets where id = 'studio-revisao';
