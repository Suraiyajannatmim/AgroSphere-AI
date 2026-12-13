import io
import unittest
from scripts.pilot_metrics import COLUMNS, amount, scenario, summarize


def report(data):
    return summarize(io.StringIO(','.join(COLUMNS) + '\n' + data))


class PilotChecks(unittest.TestCase):
    def test_missing_results_and_assistance_remain_visible(self):
        result = report('G01,app,1,1,1,0,1,1,0,90,50\nG02,usual,0,1,1,1,0,0,,60,80\nG03,app,1,0,0,0,1,1,,45,99')
        self.assertEqual(result['enrolled'], 3)
        self.assertEqual(result['app']['correct_without_help'], 1)
        self.assertEqual(result['app']['median_seconds_if_correct'], 65)
        self.assertEqual(result['counts']['returned_day7']['missing'], 2)
        self.assertEqual(result['timed_correct_pairs'], 1)
        self.assertEqual(result['median_paired_seconds_saved'], 40)

    def test_no_data_and_invalid_data(self):
        self.assertIsNone(report('')['median_paired_seconds_saved'])
        for data in ['name,usual,1,1,0,0,1,1,1,60,30', 'G01,app,0,1,0,1,2,1,1,20,30',
                     'G01,app,1,1,1,0,1,1,,90,60\n' * 2]:
            with self.assertRaises(ValueError):
                report(data)

    def test_break_even_rounds_up_and_rejects_invalid_inputs(self):
        value = scenario(amount('100'), amount('250'), amount('30'), 4)
        self.assertEqual(value['break_even_groups'], 4)
        self.assertEqual(value['monthly_balance_bdt'], '30')
        self.assertIsNone(scenario(amount('30'), amount('100'), amount('30'), 1)['break_even_groups'])
        for invalid in ['nan', '-1', '0.001']:
            with self.assertRaises(ValueError):
                amount(invalid)
