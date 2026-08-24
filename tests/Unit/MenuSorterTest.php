<?php

namespace Tests\Unit;

use App\Auth\MenuSorter;
use PHPUnit\Framework\TestCase;

class MenuSorterTest extends TestCase
{
    public function test_dashboard_first_opciones_last(): void
    {
        $sorted = MenuSorter::sort([
            ['label' => 'Opciones', 'items' => []],
            ['label' => 'Zetas', 'items' => [['label' => 'B'], ['label' => 'A']]],
            ['label' => 'Dashboard', 'items' => []],
            ['label' => 'Alfa', 'items' => []],
        ]);

        $this->assertSame('Dashboard', $sorted[0]['label']);
        $this->assertSame('Alfa', $sorted[1]['label']);
        $this->assertSame('Zetas', $sorted[2]['label']);
        $this->assertSame('Opciones', $sorted[3]['label']);
        $this->assertSame('A', $sorted[2]['items'][0]['label']);
        $this->assertSame('B', $sorted[2]['items'][1]['label']);
    }
}
