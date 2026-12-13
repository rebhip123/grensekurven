// Independent diagnostic: no SDK, external fetch, database, or writes.
export default async function(req: Request): Promise<Response> {
  console.info("[fuel-diagnostic] handler reached");
  return Response.json({status:"ok",check:"fuel-diagnostic-v1",writes:0});
}
