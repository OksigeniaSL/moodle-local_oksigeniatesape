<?php
// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

namespace local_oksigeniatesape\local;

/**
 * «Sugerencias» and «No entiendo algo» in the panel of the teacher.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\proposals
 */
#[\PHPUnit\Framework\Attributes\CoversClass(proposals::class)]
final class suggestions_test extends \advanced_testcase {
    public function test_the_button_is_for_whoever_may_propose(): void {
        $this->resetAfterTest();
        $this->setGuestUser();
        $this->assertSame('', proposals::button('local_oksigeniatesape', 'Panel del docente'));
        $this->setUser($this->getDataGenerator()->create_user());
        $html = proposals::button('local_oksigeniatesape', 'Panel del docente', 'btn btn-soft icon-btn');
        $this->assertStringContainsString('data-marandu-proposal="local_oksigeniatesape"', $html);
        $this->assertStringContainsString('local_oksigeniatesape_proposal_send', $html);
        $this->assertNotNull(proposals::assets());
    }

    public function test_every_piece_with_help_is_on_the_panel_and_its_help_is_written(): void {
        global $CFG;
        require_once($CFG->dirroot . '/local/oksigeniatesape/lib.php');
        $panel = file_get_contents($CFG->dirroot . '/local/oksigeniatesape/app/teach.js');
        $strings = get_string_manager();
        $help = local_oksigeniatesape_oks_ayudas();
        $this->assertNotEmpty($help);
        foreach ($help as $piece => $one) {
            if (strpos($piece, 'teach.tab.') === 0) {
                // The tabs are named one by one from the list of tabs.
                $this->assertStringContainsString('data-oks-anchor="teach.tab.', $panel);
                $this->assertMatchesRegularExpression("/var TABS = \\[[^\\]]*'" . substr($piece, 10) . "'/", $panel);
            } else {
                $this->assertStringContainsString('data-oks-anchor="' . $piece . '"', $panel);
            }
            $this->assertTrue($strings->string_exists($one['cadena'], 'local_oksigeniatesape'), $one['cadena']);
            $this->assertNotSame('', $one['titulo']);
        }
    }
}
