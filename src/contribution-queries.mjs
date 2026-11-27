export const contributionIndex = `CREATE INDEX IF NOT EXISTS records_by_contributor
  ON records(json_extract(body,'$.userId')) WHERE kind IN ('suggestions','comments')`;

export const contributionsForUser = `SELECT c.kind, c.body,
    json_extract(temple.body,'$.name') AS name, json_extract(target.body,'$.title') AS title
  FROM records c
  LEFT JOIN records temple ON temple.kind='temples' AND temple.id=json_extract(c.body,'$.temple')
  LEFT JOIN records target ON target.kind=json_extract(c.body,'$.kind') AND target.kind IN ('posts','photos')
    AND target.id=json_extract(c.body,'$.target')
  WHERE c.kind IN ('suggestions','comments') AND json_extract(c.body,'$.userId')=?
  ORDER BY json_extract(c.body,'$.created') DESC, c.rowid`;

export const clearTempleCovers = `UPDATE records SET body=json_set(body,'$.cover',json('false'),
    '$.revision',coalesce(json_extract(body,'$.revision'),0)+1)
  WHERE kind='photos' AND json_extract(body,'$.temple')=? AND id!=?
    AND coalesce(json_extract(body,'$.visibility'),'published')='published'
    AND coalesce(json_extract(body,'$.cover'),0) NOT IN (0,'')`;
