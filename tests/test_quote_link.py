"""Quote buttons point at the on-site form only while its switch is on."""

from pathlib import Path
import json
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
LEGACY = "https://forms.office.com/r/hXhnKAG912"


class QuoteLinkTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        result = subprocess.run(["node", "tests/quote_link_runtime.mjs"], cwd=ROOT, check=True, capture_output=True, text=True)
        cls.data = json.loads(result.stdout)

    def test_legacy_form_address_is_kept_for_fallback(self):
        self.assertEqual(self.data["legacy"], LEGACY)

    def test_switch_off_keeps_every_link_on_the_existing_form(self):
        off = self.data["off"]
        self.assertEqual(off["plain"], LEGACY)
        self.assertEqual(off["product"], LEGACY)
        self.assertEqual(set(off["pages"].values()), {LEGACY})
        self.assertEqual(off["mapped"]["contentLinks"][0]["href"], LEGACY)

    def test_switch_off_opens_the_external_form_in_a_new_tab(self):
        self.assertEqual(self.data["off"]["linkProps"], {"target": "_blank", "rel": "noopener noreferrer"})

    def test_switch_on_points_to_the_on_site_form(self):
        on = self.data["on"]
        self.assertEqual(on["plain"], "/teklif")
        self.assertEqual(on["product"], "/teklif?urun=sds2")
        self.assertEqual(on["linkProps"], {})

    def test_product_pages_preselect_their_product(self):
        pages = self.data["on"]["pages"]
        self.assertEqual(pages["/solutions/bimflex"], "/teklif?urun=bimflex")
        self.assertEqual(pages["/products/allplan-basic"], "/teklif?urun=allplan-basic")
        self.assertEqual(pages["/2027/civil"], "/teklif?urun=allplan-civil")
        self.assertEqual(pages["/solutions/ax3000/isitma"], "/teklif?urun=ax3000")
        self.assertEqual(pages["/solutions/scalypso/mobile"], "/teklif?urun=scalypso")
        self.assertEqual(pages["/products/frilo"], "/teklif?urun=frilo-scia")
        self.assertEqual(pages["/solutions/steel"], "/teklif?urun=sds2")

    def test_other_pages_open_the_form_without_a_preselection(self):
        pages = self.data["on"]["pages"]
        self.assertEqual(pages["/about"], "/teklif")
        self.assertEqual(pages["/"], "/teklif")

    def test_page_data_links_are_replaced_without_touching_other_text(self):
        mapped = self.data["on"]["mapped"]
        self.assertEqual(mapped["contentLinks"][0]["href"], "/teklif?urun=bimflex")
        self.assertEqual(mapped["contentLinks"][1]["href"], "/docs/a.pdf")
        self.assertEqual(mapped["sections"][0]["actions"][0]["href"], "/teklif?urun=bimflex")
        self.assertEqual(mapped["sections"][0]["note"], f"Form: {LEGACY}")
        self.assertEqual(mapped["title"], "BIMFlex")

    def test_replaced_links_stop_being_marked_external(self):
        links = self.data["on"]["mapped"]["contentLinks"]
        self.assertFalse(links[0]["external"])
        self.assertTrue(links[2]["external"])
        self.assertTrue(self.data["off"]["mapped"]["contentLinks"][0]["external"])

    def test_product_slug_is_known_for_product_pages_only(self):
        self.assertEqual(self.data["on"]["slugs"], ["bimflex", None])

    def test_page_data_is_copied_not_mutated(self):
        self.assertTrue(self.data["on"]["sourceUntouched"])


if __name__ == "__main__":
    unittest.main()
