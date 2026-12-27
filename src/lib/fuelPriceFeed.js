// History can grow without one country/fuel type crowding other types out of
// a single unpartitioned 100-row response. Read at most 100 rows in total.
const types = ["bensin95", "diesel"];
const countries = ["NO", "SE"];

function extractRows(response) {
  const isEnvelope = !Array.isArray(response);
  const rows = isEnvelope ? response?.items : response;
  if (!Array.isArray(rows)) throw Error("Ufullstendig drivstoffliste");
  return {
    isEnvelope,
    rows,
    hasMore: Boolean(isEnvelope && response?.has_more),
    nextCursor: isEnvelope ? response?.next_cursor || null : null,
  };
}

export async function loadRecentFuelPrices(entity) {
  const groups = countries.flatMap((country) =>
    types.map((fuel) => ({ country, fuel }))
  );
  const responses = await Promise.all(
    groups.map((group) =>
      entity.filter(group, { sort: "-price_date", limit: 25 })
    )
  );
  return responses.flatMap((response, index) => {
    const { rows } = extractRows(response);
    const { country, fuel } = groups[index];
    return rows.filter((row) => row.country === country && row.fuel === fuel);
  });
}

// Henter landsgjennomsnitt og lokale pumpepriser hver for seg, med eksplisitt
// fullstendighetskontroll for pagineringen slik at appen aldri kårer en
// bekreftet billigste stasjon hvis noen priser kan mangle.
export async function loadFuelOverviewWithMeta(
  entity,
  { averageLimit = 10, localPageSize = 100, maxLocalPages = 5 } = {}
) {
  const groups = countries.flatMap((country) =>
    types.map((fuel) => ({ country, fuel }))
  );

  const avgResponses = await Promise.all(
    groups.map((group) =>
      entity.filter(
        { ...group, is_average: true },
        { sort: "-price_date", limit: averageLimit }
      )
    )
  );

  const fetchLocalGroup = async ({ country, fuel }) => {
    const collected = [];
    const seenIds = new Set();
    const seenCursors = new Set();
    let cursor = null;
    let complete = false;
    let reason = "ok";
    let pagesFetched = 0;

    for (let page = 0; page < maxLocalPages; page += 1) {
      const options = { sort: "-price_date", limit: localPageSize };
      if (cursor) {
        options.cursor = cursor;
      } else if (page > 0) {
        options.skip = page * localPageSize;
      }

      const response = await entity.filter(
        { country, fuel, is_average: false },
        options
      );
      pagesFetched += 1;
      const { isEnvelope, rows, hasMore, nextCursor } = extractRows(response);
      const matching = rows.filter(
        (row) => row.country === country && row.fuel === fuel
      );

      let addedThisPage = 0;
      for (const row of matching) {
        if (row.id != null) {
          if (seenIds.has(row.id)) continue;
          seenIds.add(row.id);
        }
        collected.push(row);
        addedThisPage += 1;
      }

      if (nextCursor) {
        if (seenCursors.has(nextCursor)) {
          complete = false;
          reason = "repeated_cursor";
          break;
        }
        if (page === maxLocalPages - 1) {
          complete = false;
          reason = "max_pages_reached";
          break;
        }
        seenCursors.add(nextCursor);
        cursor = nextCursor;
        continue;
      }

      if (hasMore) {
        if (rows.length === 0) {
          complete = false;
          reason = "empty_page_with_more";
          break;
        }
        if (addedThisPage === 0) {
          complete = false;
          reason = "no_progress_with_more";
          break;
        }
        if (page === maxLocalPages - 1) {
          complete = false;
          reason = "max_pages_reached";
          break;
        }
        continue;
      }

      if (!isEnvelope && rows.length >= localPageSize) {
        complete = false;
        reason = "unknown_completeness_full_page";
        break;
      }

      complete = true;
      reason = "ok";
      break;
    }

    return {
      key: `${country}|${fuel}`,
      country,
      fuel,
      rows: collected,
      status: { complete, reason, pagesFetched },
    };
  };

  const localResults = await Promise.all(groups.map(fetchLocalGroup));

  const groupStatus = {};
  const averages = avgResponses.flatMap((response, index) => {
    const { isEnvelope, rows, hasMore, nextCursor } = extractRows(response);
    const { country, fuel } = groups[index];
    const key = `${country}|${fuel}`;
    const localResult = localResults[index];
    groupStatus[key] = {
      ...localResult.status,
      averageTruncated: Boolean(
        hasMore || nextCursor || (!isEnvelope && rows.length >= averageLimit)
      ),
    };
    return rows.filter(
      (row) =>
        row.country === country &&
        row.fuel === fuel &&
        row.is_average === true
    );
  });

  const locals = localResults.flatMap((result) => result.rows);
  const seen = new Set();
  const combined = [];
  for (const row of [...averages, ...locals]) {
    if (row?.id != null) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
    }
    combined.push(row);
  }

  const byFuel = {};
  for (const fuel of types) {
    byFuel[fuel] = countries.every(
      (country) => groupStatus[`${country}|${fuel}`]?.complete === true
    );
  }

  return {
    rows: combined,
    completeness: {
      complete: Object.values(groupStatus).every((g) => g.complete === true),
      byFuel,
      groups: groupStatus,
    },
  };
}

// Bakoverkompatibel wrapper som returnerer selve prislisten.
export async function loadFuelOverviewPrices(entity, options) {
  const { rows } = await loadFuelOverviewWithMeta(entity, options);
  return rows;
}
