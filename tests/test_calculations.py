import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('calculations', Path(__file__).parents[1] / 'custom_components/solar_insight/calculations.py')
calc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(calc)


def state(value, unit='W', **attributes):
    return {'state': str(value), 'attributes': {'unit_of_measurement': unit, **attributes}}


class Measurements(unittest.TestCase):
    def setUp(self):
        self.config = {'solar_power':'pv','inverter_power':'ac','grid_power':'grid','battery_power':'battery','battery_soc':'soc','grid_sign':'positive_export','battery_sign':'positive_charge'}
        self.states = {'pv':state(2610), 'ac':state(1800), 'grid':state(-300), 'battery':state(700),'soc':state(61,'%')}

    def test_watts_are_not_kilowatts(self):
        self.assertAlmostEqual(calc.calculate('solar', self.states, self.config), 2.61)

    def test_house_uses_ac_not_dc_or_double_battery(self):
        self.assertAlmostEqual(calc.calculate('home', self.states, self.config), 2.1)
        self.states['grid'] = state(300)
        self.assertAlmostEqual(calc.calculate('home', self.states, self.config), 1.5)

    def test_opposite_grid_convention(self):
        self.config['grid_sign'] = 'positive_import'
        self.states['grid'] = state(300)
        self.assertAlmostEqual(calc.calculate('home', self.states, self.config), 2.1)

    def test_missing_grid_is_not_zero(self):
        self.states['grid'] = state('unavailable')
        self.assertIsNone(calc.calculate('home', self.states, self.config))

    def test_direct_home_and_mixed_units(self):
        self.config['home_power'] = 'house'
        self.states['house'] = state(1.33,'kW')
        self.assertAlmostEqual(calc.calculate('home', self.states, self.config), 1.33)

    def test_battery_sign_and_soc(self):
        self.config['battery_sign'] = 'positive_discharge'
        self.assertAlmostEqual(calc.calculate('battery', self.states, self.config), -.7)
        self.states['soc'] = state(130,'%')
        self.assertIsNone(calc.calculate('soc', self.states, self.config))

    def test_reject_nan_and_wrong_units(self):
        for value, unit in [('NaN','kW'), ('inf','W'), ('3','kWh')]:
            self.assertIsNone(calc.power(state(value,unit)))

    def test_energy_needs_counter_metadata(self):
        self.config['solar_energy']='energy'
        self.states['energy']=state(100,'kWh',state_class='measurement')
        self.assertEqual(calc.validate_mapping(self.config,self.states)['solar_energy'],'invalid_energy')
        self.states['energy']=state(100,'kWh',state_class='total_increasing')
        self.assertNotIn('solar_energy',calc.validate_mapping(self.config,self.states))

    def test_missing_home_source(self):
        self.config.pop('inverter_power')
        self.assertEqual(calc.validate_mapping(self.config,self.states)['home_power'],'home_or_inverter')


if __name__ == '__main__':
    unittest.main()
