<?php

declare(strict_types=1);

namespace MageOs\PHPStanConfig;

final class MagentoObject
{
    public function create(): \Magento\Framework\DataObject
    {
        return new \Magento\Framework\DataObject();
    }
}
