import { InvalidInputError } from '../../core/domain/domain-error';
import { parseTargetCsv } from './parse-target-csv';

const SAMPLE = `siren,nom,entite,chiffre_affaires,effectif,naf,region,resultat_net
111111111,Alpha Logiciels,Horus,1200000,12,6201Z,Grand Est,85000
222222222,Beta Conseil,Strong,,8,7022Z,Grand Est,
333333333,Gamma Data,Horus,3500000,45,6311Z,Île-de-France,-20000
444444444,Delta Info,Horus,800000,,6202A,Grand Est,
555555555,Epsilon Web,Strong,,,6312Z,Hauts-de-France,
`;

describe('parseTargetCsv', () => {
  it('lit le fichier de démonstration et conserve les numéros de ligne', () => {
    const rows = parseTargetCsv(SAMPLE);
    expect(rows.map((row) => [row.line, row.siren, row.revenue, row.employeeCount, row.netIncome])).toEqual([
      [2, '111111111', '1200000', '12', '85000'],
      [3, '222222222', '', '8', ''],
      [4, '333333333', '3500000', '45', '-20000'],
      [5, '444444444', '800000', '', ''],
      [6, '555555555', '', '', ''],
    ]);
  });

  it('refuse un fichier sans les en-têtes attendus', () => {
    expect(() => parseTargetCsv('siren,nom\n111111111,Alpha\n')).toThrow(InvalidInputError);
  });
});
