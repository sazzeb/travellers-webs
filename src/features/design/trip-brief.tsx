import { DestinationIcon } from './destination-icon';
import {
  destinationActions,
  placeActions,
  searchedPlaces,
  selectedCities,
} from './destination-selection';
import type { DesignAction, DesignLayer, DesignVariables } from './types';
import { selectedGroups, singleCountry, type FilterChoice } from './trip-filter-selection';

export function TripBrief({
  layer,
  variables,
  onAction,
}: {
  layer: DesignLayer;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
}) {
  const groups = selectedGroups(layer, variables);
  const country = singleCountry(groups);
  const region = String(variables.destinationRegion || '');
  const cities = selectedCities(variables);
  const regionSymbol = String(variables.destinationRegionSymbol || '');
  const places = searchedPlaces(variables);
  function remove({ row, label, placeIndex }: FilterChoice) {
    if (placeIndex !== undefined)
      return (
        <button
          type="button"
          aria-label={'Remove ' + label}
          onClick={() => onAction(placeActions(places.filter((_, i) => i !== placeIndex)))}
        >
          ×
        </button>
      );
    const actions = row?.children
      ?.find((child) => child.name.startsWith('Remove '))
      ?.interactions?.find((action) => action.event === 'ON_CLICK')?.actions;
    return (
      actions && (
        <button type="button" aria-label={'Remove ' + label} onClick={() => onAction(actions)}>
          ×
        </button>
      )
    );
  }

  return (
    <div className="grouped-trip-brief">
      {Array.from(groups, ([title, sections]) =>
        Array.from(
          sections,
          ([subtitle, group]) =>
            group.choices.length > 0 && (
              <section key={title + ':' + subtitle}>
                {subtitle && (
                  <div className="brief-line brief-subtitle">
                    <h4>{subtitle}</h4>
                    {group.continent && remove(group.continent)}
                  </div>
                )}
                {group.choices.length > 0 && (
                  <ul>
                    {group.choices.map((choice) => (
                      <li
                        key={choice.row?.key ?? choice.placeIndex ?? choice.label}
                        className="brief-line"
                      >
                        <span>
                          {choice.flag && <span aria-hidden="true">{choice.flag} </span>}
                          {choice.label}
                        </span>
                        {remove(choice)}
                      </li>
                    ))}
                  </ul>
                )}
                {country &&
                  country.code === variables.destinationCountry &&
                  group.choices.some((c) => c.code === country.code) && (
                    <>
                      {region && (
                        <div>
                          <div className="brief-line brief-subtitle">
                            <h4>State or region</h4>
                          </div>
                          <ul>
                            <li className="brief-line">
                              {regionSymbol && (
                                <DestinationIcon
                                  key={regionSymbol}
                                  symbol={regionSymbol}
                                  credit={region}
                                />
                              )}
                              <span>{region}</span>
                              <button
                                type="button"
                                aria-label={'Remove ' + region}
                                onClick={() => onAction(destinationActions(country.code))}
                              >
                                ×
                              </button>
                            </li>
                          </ul>
                        </div>
                      )}
                      {cities.length > 0 && (
                        <div>
                          <div className="brief-line brief-subtitle">
                            <h4>{cities.length === 1 ? 'City' : 'Cities'}</h4>
                          </div>
                          <ul>
                            {cities.map(({ name, symbol }) => (
                              <li className="brief-line" key={name}>
                                {symbol && (
                                  <DestinationIcon key={symbol} symbol={symbol} credit={name} />
                                )}
                                <span>{name}</span>
                                <button
                                  type="button"
                                  aria-label={'Remove ' + name}
                                  onClick={() =>
                                    onAction(
                                      destinationActions(
                                        country.code,
                                        region,
                                        cities.filter((city) => city.name !== name),
                                        regionSymbol,
                                      ),
                                    )
                                  }
                                >
                                  ×
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
              </section>
            ),
        ),
      )}
    </div>
  );
}
